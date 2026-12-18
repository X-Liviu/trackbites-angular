import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthStore } from './auth.store';

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let auth: AuthStore;

  async function logIn(): Promise<void> {
    const login = auth.login({ email: 'me@example.com', password: 'secret' });
    controller
      .expectOne('/api/login')
      .flush({ token: 'jwt-123', username: 'me', name: 'Me', since: 2025 });
    await login;
  }

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', children: [] }]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthStore);
  });

  afterEach(() => controller.verify());

  it('sends the token as a Bearer header to the API', async () => {
    await logIn();
    void firstValueFrom(http.get('/api/my-aliments'));
    const req = controller.expectOne('/api/my-aliments');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-123');
    req.flush([]);
  });

  it('ends the session when the API rejects the token', async () => {
    await logIn();
    const call = firstValueFrom(http.get('/api/weeks?year=2026'));
    controller
      .expectOne('/api/weeks?year=2026')
      .flush({ error: ['token expired'] }, { status: 401, statusText: 'Unauthorized' });
    await expect(call).rejects.toMatchObject({ status: 401 });
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('trackbites.session')).toBeNull();
  });

  it('keeps the session on a 401 that is not about the token', async () => {
    await logIn();
    const call = firstValueFrom(http.put('/api/users', {}));
    controller
      .expectOne('/api/users')
      .flush(
        { error: ['Current password is incorrect'] },
        { status: 401, statusText: 'Unauthorized' },
      );
    await expect(call).rejects.toMatchObject({ status: 401 });
    expect(auth.isLoggedIn()).toBe(true);
  });

  it('never sends the token to another website', async () => {
    await logIn();
    void firstValueFrom(http.get('https://example.com/api/foods'));
    const req = controller.expectOne('https://example.com/api/foods');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush([]);
  });

  it('keeps a new session when the old token is rejected late', async () => {
    await logIn();
    const call = firstValueFrom(http.get('/api/my-aliments'));
    auth.logout();
    const login = auth.login({ email: 'me@example.com', password: 'secret' });
    controller
      .expectOne('/api/login')
      .flush({ token: 'jwt-456', username: 'me', name: 'Me', since: 2025 });
    await login;

    controller
      .expectOne('/api/my-aliments')
      .flush({ error: ['token expired'] }, { status: 401, statusText: 'Unauthorized' });
    await expect(call).rejects.toMatchObject({ status: 401 });
    expect(auth.token()).toBe('jwt-456');
  });
});
