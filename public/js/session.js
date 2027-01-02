import { get, post, setOperator, clearRetries, recoverReceipts } from './http.js';

export let canCancel = false;

export function showRecovery(message,acknowledge,retry) {
  const notice = document.createElement('p');
  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'btn btn-secondary btn-sm';
  action.textContent = retry ? 'Retry verification' : acknowledge ? 'Acknowledge saved receipt' : 'Dismiss notice';
  action.onclick = () => {
    try {
      if (retry && !retry()) return;
      if (acknowledge) acknowledge();
      notice.remove();
    } catch {
      action.textContent = 'Storage unavailable. Retry';
    }
  };
  notice.append(message,' ',action);
  document.getElementById('recovery').append(notice);
}

export function startSession(ready) {
  get('/api/me', async function (user) {
    if (!user) return;
    await setOperator(user);
    await recoverReceipts(showRecovery);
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
            clearRetries();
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
