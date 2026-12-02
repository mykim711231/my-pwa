import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { loadContent } from './data';
import './pwa/style.css';
import './style.css';

const root = createRoot(document.getElementById('root')!);

// 첫 페인트를 course.json 네트워크 응답에 묶지 않는다.
// React 스플래시를 즉시 그리고, 콘텐츠는 그 뒤에 비동기로 불러온다
// (course.json 은 SW precache 대상이라 두 번째 실행부터는 즉시 뜬다).
root.render(
  <div className="boot-splash" aria-hidden="true">
    <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" className="boot-splash__icon" />
    <div className="boot-splash__spinner" />
  </div>,
);

void loadContent()
  .then((content) => {
    document.documentElement.lang = content.course.locale;
    document.documentElement.dir = /^(ar|he|fa|ur|dv|ps)(-|$)/i.test(content.course.locale) ? 'rtl' : 'ltr';
    root.render(<HashRouter><App content={content} /></HashRouter>);
  })
  .catch(() => {
    root.render(
      <main className="stack">
        <h1>교재를 불러오지 못했어요.</h1>
        <button type="button" onClick={() => location.reload()}>다시 시도</button>
      </main>,
    );
  });
