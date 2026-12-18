export const glassGameStyles = `
#main-content { scroll-margin-top: 90px; }
.gg-label { color: var(--bt-brick); font-size: .78rem; font-weight: 800; text-transform: uppercase; letter-spacing: .13em; }
.gg { max-width: 932px; min-height: calc(100svh - 72px); margin: 0 auto; padding: clamp(20px, 4vh, 42px) 24px 54px; }
.gg h1 {
  display: flex; align-items: center; justify-content: center; gap: .35em;
  margin: 8px 0 clamp(20px, 3.5vh, 40px);
  font-size: clamp(2.1rem, 6vw, 3.85rem); line-height: 1.05; text-align: center;
}
.gg h1 em { color: var(--bt-brick); font-style: normal; }
.gg h1 svg { width: 1.35em; color: var(--bt-malt-dk); }
.gg h1 svg:last-child { transform: scaleX(-1); }
.gg-card {
  background: var(--bt-foam); border: 1px solid #b3945b; border-radius: 7px;
  outline: 3px double #c4ab75; outline-offset: -8px; box-shadow: 0 3px #e1d1b2, 0 12px 32px #57350a1c;
}
.gg-round { display: grid; grid-template-columns: 42% 1fr; min-height: 452px; }
.gg figure {
  display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 20px;
  background: #f8ebce; border-radius: 7px 0 0 7px; padding: 28px 14px;
  border-right: 1px solid #ceb88b;
}
.gg-seal {
  position: relative; width: min(94%, 290px); aspect-ratio: 1; display: grid; place-items: center;
  border-radius: 50%; border: 1px solid #bb8d3a; outline: 3px double #cca658; outline-offset: 5px;
  background: radial-gradient(circle, #fff6c6 8%, transparent 68%),
    repeating-conic-gradient(#f5d287 0deg 5deg, #fae4a7 5deg 10deg);
}
.gg-seal::before, .gg-seal::after {
  content: '✦'; position: absolute; color: #936221; font-size: 1.25rem; top: 44%; left: 7%;
}
.gg-seal::after { left: auto; right: 7%; }
.glass-art { display: block; width: 100%; }
.gg-seal .glass-art { position: absolute; width: 68%; }
.gg figcaption {
  display: flex; align-items: center; gap: 12px;
  font: 650 1.28rem/1.2 var(--font-heading); color: var(--bt-porter); text-align: center;
}
.gg figcaption::before, .gg figcaption::after { content: ''; width: 24px; border-top: 3px double #ac833f; }
.gg-panel { padding: 38px clamp(26px, 4vw, 46px); align-self: center; min-width: 0; }
.gg-meter .gg-label { display: flex; justify-content: space-between; gap: 8px; }
.gg-meter .gg-label span:last-child { color: var(--bt-muted); }
.gg-track { display: flex; gap: 5px; margin: 10px 0 22px; }
.gg-track span { flex: 1; background: #e2d6be; height: 6px; border-radius: 1px; }
.gg-track .hit { background: var(--bt-hop-dk); }
.gg-track .miss { background: var(--bt-brick); }
.gg-track .here { background: #b47915; }
.gg h2 { font-size: clamp(1.65rem, 3vw, 2rem); line-height: 1.12; text-wrap: balance; }
.gg button { font-family: inherit; }
.gg figure, .gg p, .gg h2 { margin: 0; }
.gg .gg-day { text-align: center; }
.gg .gg-banner { display: block; width: 100%; max-width: 620px; height: auto; margin: 0 auto 1.1rem; border-radius: 10px; border: 1px solid rgba(0,0,0,.12); }
.gg [hidden] { display: none !important; }
.gg :focus-visible, .gg .btn:focus-visible { outline: 3px solid var(--bt-stout); outline-offset: 3px; box-shadow: none; }
.gg-card, .gg button, .gg a { scroll-margin-block: 90px 14px; }
@media (max-width: 767px) {
  .gg-card, .gg button, .gg a { scroll-margin-bottom: calc(88px + env(safe-area-inset-bottom)); }
}
@media (max-width: 360px) {
  .mobile-bottom-nav .bottom-nav-item { min-width: 0; padding-inline: 0; }
}
.gg-choices { display: grid; gap: 10px; margin-top: 22px; }
.gg-choices button {
  display: flex; align-items: center; gap: 14px; min-height: 52px; padding: 9px 14px;
  background: #fffef8; border: 1px solid #9a8052; border-radius: 6px; box-shadow: 0 2px #ebdfc4;
  cursor: pointer; color: var(--bt-ink); font-size: 1rem; font-weight: 650; text-align: left;
}
.gg-choices button span:first-child {
  display: grid; place-items: center; flex: none; width: 28px; height: 28px; background: var(--bt-paper);
  border-radius: 50%; color: var(--bt-brick); font-weight: 800; font-size: .84rem;
}
@media (hover: hover) {
  .gg-choices button:hover { border-color: var(--bt-brick); background: #fff3db; }
  .gg-choices button:hover span:first-child { background: var(--bt-brick); color: white; }
}
.gg-choices button:active { background: #f6e1b8; }
.gg-right { color: var(--bt-hop-dk); }
.gg-wrong { color: var(--bt-brick); }
.gg-feedback { line-height: 1.5; }
.gg-feedback h2 { margin: 5px 0 12px; }
.gg #gg-fact { margin-top: 8px; font-size: .9rem; color: var(--bt-muted); }
.gg a { color: var(--bt-brick); text-decoration: underline; text-underline-offset: .18em; }
.gg .gg-source { font-size: .83rem; color: var(--bt-muted); margin-top: 10px; }
.gg .btn { display: inline-flex; align-items: center; gap: 8px; justify-content: center; border-radius: 6px; transition: none; min-height: 48px; }
.gg .btn:hover { transform: none; }
.gg-next { margin: 18px 0 12px; width: 100%; }
.gg-near { display: block; text-align: center; font-size: .9rem; font-weight: 600; }
.gg-book {
  display: flex; justify-content: center; align-items: center; gap: 16px; margin-top: 24px;
  font-size: .95rem; color: var(--bt-muted);
}
.gg-book strong { margin-left: .25em; color: var(--bt-ink); }
.gg-book span:nth-child(2) { color: var(--bt-malt-dk); }
.gg-guide {
  margin-top: 24px; padding: 0 clamp(16px, 4vw, 36px);
  background: var(--bt-foam); border: 1px solid var(--bt-line); border-radius: 7px;
}
.gg-guide summary {
  padding: 16px 0; color: var(--bt-brick); font-weight: 650; cursor: pointer;
  scroll-margin-block: 90px; text-wrap: balance;
}
.gg-guide summary:hover { color: var(--bt-stout); }
.gg-guide h2 { margin: 10px 0; }
.gg-pairings {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  gap: 22px 36px; padding: 24px 0 30px;
}
.gg-pairings section { border-top: 1px solid var(--bt-line); padding-top: 16px; }
.gg-pairings h3 { font-size: 1.35rem; margin: 0 0 4px; }
.gg-pairings strong { color: var(--bt-hop-dk); }
.gg-pairings p + p { margin-top: 6px; }
.gg-results { padding: 34px; text-align: center; }
.gg-results h2 { margin: 8px 0; font-size: clamp(2rem, 5vw, 3rem); }
.gg-score { font: 700 3rem/1 var(--font-heading); color: var(--bt-brick); }
.gg-score span { font-size: .65em; }
.gg-shelf { display: grid; grid-template-columns: repeat(10, 1fr); margin: 18px auto; list-style: none; padding: 0; }
.gg-shelf li { font-size: 1.3rem; font-weight: 800; }
.gg-actions { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; }
.gg-results p[role=status]:not(:empty) { margin-top: 16px; }
.gg-results input { width: 100%; padding: 8px; margin-top: 8px; font-size: 1rem; }
@media (max-width: 730px) {
  .gg-label { font-size: .71rem; letter-spacing: .09em; }
  .gg { max-width: 500px; padding: 12px 12px 30px; }
  .gg h1 { margin: 6px 0 14px; font-size: clamp(1.55rem, 8vw, 2.5rem); gap: .25em; }
  .gg h1 svg { width: 1.1em; }
  .gg-round { display: block; }
  .gg figure { padding: 22px 12px 12px; gap: 12px; border-radius: 7px 7px 0 0; border-right: 0; border-bottom: 1px solid #ceb88b; }
  .gg-seal { width: clamp(132px, 17svh, 180px); }
  .gg-seal::before, .gg-seal::after { font-size: .85rem; }
  .gg figcaption { font-size: 1.08rem; }
  .gg-panel { padding: 15px 22px 22px; }
  .gg-track { margin: 7px 0 12px; gap: 4px; }
  .gg-feedback h2 { margin-bottom: 8px; }
  .gg-next { margin: 14px 0 10px; }
  .gg h2 { font-size: 1.5rem; }
  .gg-choices { margin-top: 14px; gap: 8px; }
  .gg-choices button { padding: 8px 10px; gap: 10px; min-height: 46px; font-size: .94rem; }
  .gg-book { margin-top: 12px; font-size: .875rem; }
  .gg-shelf { grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .gg-results { padding: 26px 18px; }
  .gg-results h2 { font-size: 2rem; }
  .gg-actions .btn { padding: 12px 14px; }
}
`;
