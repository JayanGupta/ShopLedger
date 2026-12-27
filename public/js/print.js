'use strict';
window.addEventListener('pageshow', function (event) { if (event.persisted) window.location.reload(); });
document.getElementById('print-invoice').onclick = function () { window.print(); };
