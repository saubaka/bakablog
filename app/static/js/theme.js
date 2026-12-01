/* Runs before the first paint: marks that scripts are on (so entrances start hidden) and shows the loading screen once per visit. */
(function () {
  var d = document.documentElement
  d.classList.add('js')
  /* the loading screen shows once per visit, never inside the admin preview */
  try { if (sessionStorage.getItem('bb-boot') || /[?&]preview=/.test(location.search)) d.classList.add('booted'); else sessionStorage.setItem('bb-boot', '1') } catch (e) { d.classList.add('booted') }
})()
