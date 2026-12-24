/* ---------- the phone layout: tabs at the bottom, a row of buttons above the keyboard, and lists that open from the bottom ---------- */
if (PHONE) {
  document.documentElement.classList.add('phone');
  G.wide = true;
  const bar = document.createElement('div');
  bar.id = 'kb';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Writing');
  bar.innerHTML = [
    ['at', '@', 'Add a verse or point'],
    ['tag', '#', 'Tag'],
    ['ul', '•', 'Bullets'],
    ['in', '⇥', 'Indent'],
    ['B', '<b>B</b>', 'Bold'],
    ['U', '<u>U</u>', 'Underline'],
    ['undo', '↶', 'Undo'],
    ['ok', 'Done', 'Close the keyboard'],
  ]
    .map(([a, t, n]) => `<button data-kb="${a}" aria-label="${n}">${t}</button>`)
    .join('');
  document.body.append(bar);
  const press = {
    at: () => typeIn('@'),
    tag: () => typeIn('#'),
    ul: () => DOES.ul(),
    in: () =>
      inEd(() =>
        document.execCommand(
          getSelection().anchorNode?.parentElement.closest('li') ? 'indent' : 'insertUnorderedList',
        ),
      ),
    B: () => document.execCommand('bold'),
    U: () => document.execCommand('underline'),
    undo: () => {
      const ed = editing();
      if (ed && !undoQuote(ed, false)) document.execCommand('undo');
    },
    ok: () => document.activeElement.blur(),
  };
  let handled = 0;
  const hit = e => {
    const b = e.target.closest('[data-kb]');
    e.preventDefault();
    if (!b || (e.type === 'click' && Date.now() - handled < 600)) return;
    if (e.type === 'touchend') handled = Date.now();
    press[b.dataset.kb]();
    const ed = editing();
    if (ed) keep(ed);
  };
  bar.addEventListener('touchend', hit);
  bar.addEventListener('mousedown', e => e.preventDefault());
  bar.addEventListener('click', hit);
  // the keyboard covers the bottom of the page, so the page is made as tall as the part you can see
  const vv = window.visualViewport,
    fit = () => {
      const kb = innerHeight - vv.height > 120;
      document.body.style.height = kb ? vv.height + 'px' : '';
      document.body.classList.toggle('typing', kb || !!editing());
      if (kb) scrollTo(0, 0);
      if (editing())
        requestAnimationFrame(() => {
          const s = getSelection();
          if (!s.rangeCount) return;
          let r = s.getRangeAt(0).getBoundingClientRect();
          if (!r.height)
            r = (
              s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement
            ).getBoundingClientRect();
          const box = $('.ws') || main,
            m = box.getBoundingClientRect();
          if (r.bottom > m.bottom - 60 || r.top < m.top + 10)
            box.scrollTop += r.top - m.top - m.height * 0.35;
        });
    };
  vv?.addEventListener('resize', fit);
  vv?.addEventListener('scroll', () => {
    if (vv.offsetTop) scrollTo(0, 0);
  });
  document.addEventListener('focusin', () => setTimeout(fit, 50));
  document.addEventListener('focusout', () => setTimeout(fit, 50));
  // make sure the page really is on the screen, and leave a short report (sizes and errors only) for the Mac
  const check = () => {
    if (main.getBoundingClientRect().height < 100 && !editing()) {
      document.documentElement.style.height = document.body.style.height =
        Math.max(innerHeight, screen.height) + 'px';
      draw();
    }
    const r = main.getBoundingClientRect(),
      c = getComputedStyle(document.body);
    native
      .postMessage({
        op: 'check',
        page: {
          inner: [innerWidth, innerHeight],
          seen: [vv?.width, vv?.height],
          screen: [screen.width, screen.height],
          main: [r.x, r.y, r.width, r.height],
          rows: $$('.row').length,
          letters: main.innerText.length,
          hidden: document.hidden,
          colors: [c.color, c.backgroundColor],
          errors: pageErrors,
          on: navigator.userAgent,
        },
      })
      .catch(() => {});
  };
  setTimeout(check, 1500);
  setTimeout(check, 6000);
  // a long press selects words; there is no mouse button to let go of, so watch the selection itself
  let sel;
  document.addEventListener('selectionchange', () => {
    clearTimeout(sel);
    sel = setTimeout(() => {
      if (!editing() && !getSelection().isCollapsed) showFloat();
      else if (!tray.length) hideFloat();
    }, 350);
  });
  document.addEventListener(
    'click',
    e => {
      if (document.body.classList.contains('shownav') && !e.target.closest('nav,[data-a=nav]'))
        document.body.classList.remove('shownav');
    },
    true,
  );
}
