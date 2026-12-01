/* Login and setup: show or hide the password. */
document.querySelectorAll('[data-eye]').forEach(function (b) {
  b.addEventListener('click', function () {
    var i = b.parentNode.querySelector('input'), on = i.type === 'password'
    i.type = on ? 'text' : 'password'
    b.setAttribute('aria-pressed', String(on))
    b.setAttribute('aria-label', on ? '隐藏密码' : '显示密码')
  })
})
