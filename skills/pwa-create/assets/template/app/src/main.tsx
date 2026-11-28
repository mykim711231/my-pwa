import { createRoot } from 'react-dom/client';
import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import config from '../pwa.json';
import { InstallCard, PendingUpdate, PwaSettings, ShareApp } from './pwa/settings';
import './pwa/style.css';

function Home() {
  return <>
    <section className="hero stack">
      <h1>{config.name}</h1>
      {config.description && <p>{config.description}</p>}
      <div className="buttons"><ShareApp /></div>
    </section>
    <PendingUpdate />
    <InstallCard />
  </>;
}

function App() {
  return <>
    <header className="top"><Link to="/">{config.name}</Link><Link to="/settings">설정</Link></header>
    <main className="stack">
      <Routes>
        <Route path="/settings" element={<>
          <h1>설정</h1>
          <PwaSettings offlineDescription="처음 연결했을 때 앱을 저장해 두면 기본 화면과 설정을 오프라인에서도 열 수 있어요." />
        </>} />
        <Route path="*" element={<Home />} />
      </Routes>
    </main>
  </>;
}

createRoot(document.getElementById('root')!).render(<HashRouter><App /></HashRouter>);
