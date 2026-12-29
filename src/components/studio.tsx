
import { Link, useRouterState, useNavigate } from '@tanstack/react-router';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Workflow,
  X,
  Zap,
} from 'lucide-react';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase';

export const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/analytics', label: 'AI Analytics Agent', icon: BarChart3 },
  { to: '/production', label: 'AI Production Agent', icon: Sparkles },
  { to: '/history', label: 'Execution History', icon: Clock3 },
  { to: '/reports', label: 'Generated Reports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings2 },
] as const;

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <Workflow size={22} />
      </span>
      <span>
        AI Workflow
        <span className="brand-sub">STUDIO</span>
      </span>
    </div>
  );
}

export function StudioShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({
    select: (s) => s.location.pathname,
  });

  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [dialog, setDialog] = useState('');
  const [search, setSearch] = useState('');
  const [ready, setReady] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<any>(null);

  const isAuthPage =
    pathname === '/login' || pathname === '/signup';

  useEffect(() => {
    setReady(true);

    let mounted = true;

    async function checkSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) {
        console.error('Session error:', error.message);
      }

      setUser(data.session?.user ?? null);
      setAuthReady(true);
    }

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setAuthReady(true);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;

    if (!user && !isAuthPage) {
      navigate({ to: '/login', replace: true });
    }

    if (user && isAuthPage) {
      navigate({ to: '/', replace: true });
    }
  }, [authReady, user, isAuthPage, navigate]);

  async function handleLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error('Logout error:', error.message);
      return;
    }

    setUser(null);
    navigate({ to: '/login', replace: true });
  }

  if (isAuthPage) {
    return <>{children}</>;
  }

  if (!authReady || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-foreground">
        Checking authentication...
      </div>
    );
  }

  const displayName =
    user.user_metadata?.full_name ||
    user.email?.split('@')[0] ||
    'User';

  const initials = displayName
    .split(' ')
    .map((part: string) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const current =
    navItems.find((n) => n.to === pathname)?.label ?? 'Workspace';

  return (
    <div className={`studio ${collapsed ? 'is-collapsed' : ''}`}>
      <aside className={`sidebar ${mobile ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <Brand />
          <button
            className="icon-button mobile-close"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          >
            <X size={18} />
          </button>
        </div>

        <button
          className="workspace-switch"
          onClick={() => setDialog('workspace')}
        >
          <span className="workspace-avatar">W</span>
          <span className="workspace-name">
            My workspace
            <small>Personal workspace</small>
          </span>
          <ChevronDown size={15} />
        </button>

        <div className="nav-label">WORKSPACE</div>

        <nav aria-label="Main navigation">
          {navItems.map((n, i) => (
            <Link
              key={n.to}
              to={n.to}
              onClick={() => setMobile(false)}
              className={`nav-item ${
                pathname === n.to ? 'active' : ''
              } ${i === 5 ? 'settings-nav' : ''}`}
              title={collapsed ? n.label : undefined}
            >
              <n.icon size={18} />
              <span>{n.label}</span>
              {i === 1 || i === 2 ? (
                <span className="nav-ai">AI</span>
              ) : null}
            </Link>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="plan-card">
            <span className="plan-icon">
              <Zap size={17} />
            </span>
            <h3>A little more possibility.</h3>
            <p>Power your ideas with intelligent workflows.</p>
            <button onClick={() => setDialog('plan')}>
              Explore the possibilities <ArrowUpRight size={14} />
            </button>
          </div>

          <button
            className="nav-item"
            onClick={() => setDialog('help')}
          >
            <CircleHelp size={18} />
            <span>Help & resources</span>
            <ArrowUpRight size={14} />
          </button>

          <div className="sidebar-person">
            <span className="avatar">{initials}</span>

            <span className="person-name">
              {displayName}
              <small>{user.email}</small>
            </span>

            <button
              type="button"
              className="icon-button"
              aria-label="Log out"
              title="Log out"
              onClick={handleLogout}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {mobile && (
        <button
          className="mobile-overlay"
          aria-label="Dismiss navigation"
          onClick={() => setMobile(false)}
        />
      )}

      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button desktop-toggle"
              onClick={() => setCollapsed(!collapsed)}
              aria-label={
                collapsed ? 'Expand navigation' : 'Collapse navigation'
              }
            >
              <PanelLeftClose size={18} />
            </button>

            <button
              className="icon-button mobile-toggle"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu size={20} />
            </button>

            <span>Workspace</span>
            <ChevronRight size={13} />
            <strong>{current}</strong>
          </div>

          <div className="topbar-actions">
            {ready && (
              <button
                className="topbar-search"
                aria-label="Search workspace"
                onClick={() => setDialog('search')}
              >
                <Search size={16} />
                <span>Search anything...</span>
                <kbd>⌘ K</kbd>
              </button>
            )}

            <button
              className="notification-button icon-button"
              aria-label="Notifications"
              onClick={() => setDialog('notifications')}
            >
              <Bell size={18} />
              <i />
            </button>

            <span className="avatar top-avatar">{initials}</span>
          </div>
        </header>

        <main>{children}</main>

        <footer>
          <span>
            AI Workflow Studio
            <span className="footer-dot"> · </span>
            Your ideas. In motion.
          </span>
          <span>
            <i className="status-dot" /> Connected
          </span>
        </footer>
      </div>

      <Dialog
        open={!!dialog}
        onOpenChange={() => setDialog('')}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog === 'search'
                ? 'Search workspace'
                : dialog === 'notifications'
                  ? 'Notifications'
                  : dialog === 'workspace'
                    ? 'Your workspace'
                    : dialog === 'plan'
                      ? 'One workspace. More possibilities.'
                      : 'Help & resources'}
            </DialogTitle>

            <DialogDescription>
              {dialog === 'notifications'
                ? 'You’re all caught up.'
                : dialog === 'workspace'
                  ? 'My workspace is your personal workspace.'
                  : dialog === 'plan'
                    ? 'Explore your analytics and production workflows.'
                    : dialog === 'help'
                      ? 'Upload a spreadsheet to analyse your data.'
                      : 'Find a page in your workspace.'}
            </DialogDescription>
          </DialogHeader>

          {dialog === 'search' && (
            <>
              <Input
                aria-label="Search pages"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search pages..."
              />

              <div className="search-results">
                {navItems
                  .filter((n) =>
                    n.label
                      .toLowerCase()
                      .includes(search.toLowerCase())
                  )
                  .map((n) => (
                    <Link
                      to={n.to}
                      key={n.to}
                      onClick={() => setDialog('')}
                    >
                      <n.icon size={17} />
                      {n.label}
                      <ChevronRight size={15} />
                    </Link>
                  ))}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

export function PreviewBadge() {
  return (
    <span className="preview-badge">
      <span /> Sample data
    </span>
  );
}

export function PageMeta(title: string, description: string) {
  return {
    meta: [
      { title: `${title} | AI Workflow Studio` },
      { name: 'description', content: description },
      { property: 'og:title', content: `${title} | AI Workflow Studio` },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  };
}

export const activities = [
  {
    name: 'Monthly sales analysis',
    file: 'sales_data_november.csv',
    type: 'Analytics',
    date: 'Nov 24, 2026',
    time: '10:42 AM',
    status: 'Completed',
  },
  {
    name: 'Summer launch campaign',
    file: 'Brand awareness · 60 seconds',
    type: 'Production',
    date: 'Nov 24, 2026',
    time: '09:18 AM',
    status: 'Completed',
  },
  {
    name: 'Customer insights report',
    file: 'customer_feedback.xlsx',
    type: 'Analytics',
    date: 'Nov 23, 2026',
    time: '04:36 PM',
    status: 'Completed',
  },
  {
    name: 'Product explainer video',
    file: 'Product education · 90 seconds',
    type: 'Production',
    date: 'Nov 23, 2026',
    time: '02:15 PM',
    status: 'Failed',
  },
];

export function ActivityTable({
  filter = '',
  onView,
}: {
  filter?: string;
  onView: (name: string) => void;
}) {
  return (
    <div className="table-scroll">
      <table className="activity-table">
        <thead>
          <tr>
            <th>WORKFLOW NAME</th>
            <th>AGENT</th>
            <th>EXECUTED AT</th>
            <th>STATUS</th>
            <th />
          </tr>
        </thead>

        <tbody>
          {activities
            .filter(
              (a) => !filter || a.type.toLowerCase() === filter
            )
            .map((a) => (
              <tr key={a.name}>
                <td>
                  <div className="workflow-cell">
                    <span
                      className={`table-icon ${
                        a.type === 'Production'
                          ? 'production-color'
                          : ''
                      }`}
                    >
                      {a.type === 'Analytics' ? (
                        <BarChart3 size={17} />
                      ) : (
                        <Sparkles size={17} />
                      )}
                    </span>

                    <span>
                      <strong>{a.name}</strong>
                      <small>{a.file}</small>
                    </span>
                  </div>
                </td>

                <td>
                  <span className="type-label">{a.type}</span>
                </td>

                <td>
                  {a.date}
                  <small>{a.time}</small>
                </td>

                <td>
                  <span
                    className={`execution-status ${
                      a.status === 'Failed' ? 'failed' : ''
                    }`}
                  >
                    {a.status === 'Failed' ? (
                      <X size={11} />
                    ) : (
                      <Check size={11} />
                    )}
                    {a.status}
                  </span>
                </td>

                <td>
                  <button
                    className="icon-button"
                    aria-label={`View ${a.name}`}
                    onClick={() => onView(a.name)}
                  >
                    <ArrowUpRight size={16} />
                  </button>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

export function SampleResult({
  name,
  onClose,
}: {
  name: string;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!name} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{name}</DialogTitle>
          <DialogDescription>
            This is a sample entry for layout preview, not a real
            execution. No AI results have been generated or saved.
          </DialogDescription>
        </DialogHeader>

        <div className="empty-result">
          <FileText size={32} />
          <h3>Your results will appear here</h3>
          <p>
            Connect the AI services and saved workflows to view real
            reports and production packages.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AgentVisual({
  production = false,
}: {
  production?: boolean;
}) {
  return (
    <div
      className={`agent-visual ${
        production ? 'creative-visual' : ''
      }`}
      aria-hidden="true"
    >
      <div className="visual-orbit orbit-one" />
      <div className="visual-orbit orbit-two" />
      <div className="visual-dots" />

      <div className="visual-node node-left">
        {production ? (
          <FileText size={20} />
        ) : (
          <BarChart3 size={20} />
        )}
      </div>

      <div className="visual-line line-left" />

      <div className="visual-core">
        {production ? (
          <Sparkles size={31} />
        ) : (
          <Workflow size={31} />
        )}
      </div>

      <div className="visual-line line-right" />

      <div className="visual-node node-right">
        {production ? (
          <Activity size={20} />
        ) : (
          <FileText size={20} />
        )}
      </div>

      <span className="visual-mini mini-top">
        <Plus size={12} />
      </span>

      <span className="visual-mini mini-bottom">
        <Check size={12} />
      </span>
    </div>
  );
}

export function NewWorkflowButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        className="button-primary"
        onClick={() => setOpen(true)}
      >
        <Plus size={16} /> New workflow
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>What will you create?</DialogTitle>
            <DialogDescription>
              Choose an agent to start a new workflow.
            </DialogDescription>
          </DialogHeader>

          <div className="new-workflow-options">
            <Link
              to="/analytics"
              onClick={() => setOpen(false)}
            >
              <BarChart3 />
              <strong>Analytics workflow</strong>
              <span>Find the story in your data.</span>
              <ArrowUpRight size={18} />
            </Link>

            <Link
              to="/production"
              onClick={() => setOpen(false)}
            >
              <Sparkles />
              <strong>Production workflow</strong>
              <span>Turn a brief into a creative plan.</span>
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
