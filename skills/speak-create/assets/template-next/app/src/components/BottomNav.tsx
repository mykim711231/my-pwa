import { Link, useLocation } from 'react-router-dom';
import Icon from './Icon';
import { useResumeNav } from '../hooks/useResumeNav';

const items = [
  { to: '/', label: '홈', icon: 'home' },
  { to: '/path', label: '목차', icon: 'book' },
  { to: '/passive', label: '편하게 듣기', icon: 'headphones' },
  { to: '/study', label: '학습', icon: 'target' },
  { to: '/settings', label: '설정', icon: 'settings' },
];

const STUDY = /^\/(?:study|daily|mastery|review|flashcards|lesson\/[^/]+\/(?:mastery|practice))(?:\/|$)/;

export default function BottomNav() {
  const { pathname } = useLocation();
  const { navRef, revision } = useResumeNav();

  return (
    <nav key={revision} ref={navRef} data-app-bottom-nav aria-label="하단 메뉴" className="fixed bottom-0 inset-x-0 z-30 [transform:translateZ(0)] bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-xl flex">
        {items.map((item) => {
          const exact = pathname === item.to;
          const inSection = item.to === '/study' ? STUDY.test(pathname)
            : item.to === '/path' ? pathname.startsWith('/lesson/') && !STUDY.test(pathname)
            : item.to === '/settings' && pathname.startsWith('/settings/');
          return (
            <Link key={item.to} to={item.to} aria-current={exact ? 'page' : inSection ? 'location' : undefined}
              className={`flex-1 py-2 text-center text-xs ${exact || inSection ? 'text-brand font-semibold' : 'text-slate-500'}`}>
              <Icon name={item.icon} className="mx-auto mb-0.5" size={22} />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
