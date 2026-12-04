import { LANG } from '../lang/config';
import { Link } from 'react-router-dom';
import Icon from './Icon';
import { APP_NAME } from '../types/brand';

export default function TopBar() {
  return (
    <header data-app-header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-paper/95 backdrop-blur px-4 py-2.5">
      <Link to="/" className="flex items-center gap-2 min-w-0" aria-label="@@APP_NAME@@ 홈">
        <span className="grid h-9 w-9 flex-none place-items-center rounded-lg bg-brand text-white text-[9px] font-extrabold leading-[1.05] text-center">
          {LANG.brandLine1}<br />{LANG.brandLine2}
        </span>
        <span className="font-bold text-brand text-lg">{APP_NAME}</span>
        <span className="text-sm text-slate-500 truncate">@@LANG_KO@@ 회화</span>
      </Link>
      <nav className="flex items-center gap-1">
        <Link to="/help" aria-label="도움말" className="rounded-full p-2 text-slate-700 hover:bg-slate-100"><Icon name="help" size={22} /></Link>
        <Link to="/settings" aria-label="설정" className="rounded-full p-2 text-slate-700 hover:bg-slate-100"><Icon name="settings" size={22} /></Link>
      </nav>
    </header>
  );
}
