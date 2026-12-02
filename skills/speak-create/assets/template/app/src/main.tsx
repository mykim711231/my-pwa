import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { loadContent } from './data';
import './pwa/style.css';
import './style.css';

const root = createRoot(document.getElementById('root')!);
void loadContent().then((content) => {
  document.documentElement.lang = content.course.locale;
  document.documentElement.dir = /^(ar|he|fa|ur|dv|ps)(-|$)/i.test(content.course.locale) ? 'rtl' : 'ltr';
  root.render(<HashRouter><App content={content} /></HashRouter>);
}).catch(() => root.render(<main className="stack"><h1>교재를 열 수 없어요.</h1><button type="button" onClick={() => location.reload()}>다시 열기</button></main>));
