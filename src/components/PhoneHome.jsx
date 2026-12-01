import { useEffect, useState } from 'react';
import { ChatLineIcon, DiaryLineIcon } from './LineIcons';

function CalendarLineIcon({ size = 26, color = '#ffffff' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="4" width="18" height="18" rx="3" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function DogJournalLineIcon({ size = 26, color = '#ffffff' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 4h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5z" />
      <line x1="5" y1="8" x2="3" y2="8" />
      <line x1="5" y1="12" x2="3" y2="12" />
      <line x1="5" y1="16" x2="3" y2="16" />
      <circle cx="10.5" cy="11.5" r="0.8" fill={color} stroke="none" />
      <circle cx="14.5" cy="11.5" r="0.8" fill={color} stroke="none" />
      <path d="M10.5 14.5c.6.8 1.4 1.2 2 1.2s1.4-.4 2-1.2" />
    </svg>
  );
}

function formatNow() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const month = now.getMonth() + 1;
  const day = now.getDate();
  const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const week = weekNames[now.getDay()];
  return {
    time: `${hh}:${mm}`,
    dateText: `${month}月${day}日 ${week}`,
  };
}

export default function PhoneHome({ onOpenApp }) {
  const [clock, setClock] = useState(formatNow);

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(formatNow());
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const apps = [
    {
      id: 'chat',
      name: '私聊',
      renderIcon: () => <ChatLineIcon size={26} color="#ffffff" />,
      bg: 'linear-gradient(135deg, #ffb8d0 0%, #f28cb0 100%)',
      shadow: '0 8px 18px rgba(235, 136, 172, 0.14)',
      ready: true,
    },
    {
      id: 'diary',
      name: '克劳德日记',
      renderIcon: () => <DiaryLineIcon size={26} color="#ffffff" />,
      bg: 'linear-gradient(135deg, #ffc2d8 0%, #eb94b5 100%)',
      shadow: '0 8px 18px rgba(226, 134, 168, 0.14)',
      ready: true,
    },
    {
      id: 'calendar',
      name: '日历',
      renderIcon: () => <CalendarLineIcon size={26} color="#ffffff" />,
      bg: 'linear-gradient(135deg, #ffcce0 0%, #f09ec0 100%)',
      shadow: '0 8px 18px rgba(232, 144, 180, 0.14)',
      ready: true,
    },
    {
      id: 'dog-journal',
      name: '小狗手记',
      renderIcon: () => <DogJournalLineIcon size={26} color="#ffffff" />,
      bg: 'linear-gradient(135deg, #ffd1e3 0%, #ed97ba 100%)',
      shadow: '0 8px 18px rgba(228, 138, 174, 0.14)',
      ready: true,
    },
  ];

  return (
    <div
      style={{
        flex: 1,
        minHeight: 460,
        padding: '22px 18px 24px',
        background:
          'radial-gradient(circle at top, #fff9fb 0%, #fdf0f5 58%, #fae5ee 100%)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
      }}
    >
      <div>
        {/* 桌面时钟小组件 */}
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.8)',
            backdropFilter: 'blur(8px)',
            border: '1px solid #fae3ec',
            borderRadius: 20,
            padding: '16px 18px',
            marginBottom: 22,
            boxShadow: '0 6px 18px rgba(235, 150, 182, 0.08)',
          }}
        >
          <div
            style={{
              fontSize: 34,
              fontWeight: 700,
              letterSpacing: 1,
              color: '#4a323b',
              lineHeight: 1.1,
            }}
          >
            {clock.time}
          </div>
          <div
            style={{
              marginTop: 6,
              fontSize: 13,
              color: '#8e6f7b',
            }}
          >
            {clock.dateText} · 小手机桌面
          </div>
        </div>

        {/* 应用图标网格 */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 16,
          }}
        >
          {apps.map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={() => {
                if (app.ready) {
                  onOpenApp(app.id);
                }
              }}
              style={{
                background: 'transparent',
                border: 'none',
                padding: 4,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 7,
                cursor: app.ready ? 'pointer' : 'default',
              }}
            >
              <div
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: 18,
                  background: app.bg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: app.shadow,
                  border: '2px solid rgba(255, 255, 255, 0.92)',
                }}
              >
                {app.renderIcon()}
              </div>
              <span
                style={{
                  fontSize: 12.5,
                  fontWeight: 600,
                  color: '#4a323b',
                }}
              >
                {app.name}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* 底部提示 */}
      <div
        style={{
          textAlign: 'center',
          fontSize: 12,
          color: '#9a7d88',
          paddingTop: 18,
        }}
      >
        点击应用图标进入对应功能，底部横条可随时返回桌面
      </div>
    </div>
  );
}
