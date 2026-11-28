import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { loadContent } from './data';
import './style.css';

const root = createRoot(document.getElementById('root')!);
root.render(<main>교재를 불러오는 중이에요…</main>);
void loadContent().then((content) => {
  const light = (piece: string) => {
    const c = parseInt(piece, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const color = content.course.color;
  const luminance = light(color.slice(1, 3)) * 0.2126 + light(color.slice(3, 5)) * 0.7152 + light(color.slice(5, 7)) * 0.0722;
  document.documentElement.style.setProperty('--brand', color);
  document.documentElement.style.setProperty('--ink', luminance > 0.18 ? '#101828' : '#fff');
  root.render(<HashRouter><App content={content} /></HashRouter>);
}).catch(() => root.render(<main className="stack"><h1>교재를 열 수 없어요.</h1><button type="button" onClick={() => location.reload()}>다시 열기</button></main>));
