import { get, post, setOperator } from './http.js';

export let canCancel = false;

export function startSession(ready) {
  get('/api/me', function (user) {
    if (!user) return;
    setOperator(user);
    canCancel = user.role === 'manager';
    let label = document.getElementById('operator');
    label.textContent = (user.csrfToken ? user.name : 'Local') + ' · ' + user.role;
    label.hidden = false;
    if (user.csrfToken) {
      let logout = document.getElementById('logout');
      logout.hidden = false;
      logout.onclick = function () {
        logout.disabled = true;
        post('/auth/logout', {}, function (status) {
          if (status === 200) {
            sessionStorage.clear();
            window.location.replace('/auth/signed-out');
          } else {
            logout.disabled = false;
            label.textContent = 'Sign out failed. Retry.';
          }
        });
      };
    }
    if (user.role === 'accountant') {
      document.getElementById('place').disabled = true;
      document.getElementById('btn-record-settlement').disabled = true;
    }
    ready();
  });
}
