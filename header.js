(function () {
  var toggle = document.querySelector('.site-header-search-toggle');
  var panel = document.querySelector('.site-header-search-panel');
  if (toggle && panel) {
    toggle.addEventListener('click', function () {
      var willOpen = panel.hidden;
      panel.hidden = !willOpen;
      toggle.setAttribute('aria-expanded', String(willOpen));
      if (willOpen) {
        var input = panel.querySelector('input');
        if (input) input.focus();
      }
    });
  }
  // 横に送るメニューで、今いるカテゴリが画面の外に隠れないようにする
  var nav = document.querySelector('.site-header-nav');
  var current = nav && nav.querySelector('.active, [aria-current]');
  if (current && nav.scrollWidth > nav.clientWidth) {
    nav.scrollLeft += current.getBoundingClientRect().left - nav.getBoundingClientRect().left - 24;
  }
})();
