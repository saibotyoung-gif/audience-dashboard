'use client';

import { useState, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  Legend,
  BarChart,
  Bar,
} from 'recharts';

// ============================================
// CONFIGURATION - Update these values
// ============================================
const CONFIG = {
  // Your n8n webhook URL - update this after setting up the webhook
  WEBHOOK_URL: process.env.NEXT_PUBLIC_WEBHOOK_URL || '',
  // Set to true to use demo data (for testing before webhook is ready)
  USE_DEMO_DATA: true,
  // Refresh interval in milliseconds (0 = no auto-refresh)
  REFRESH_INTERVAL: 0,
};

// ============================================
// TYPES
// ============================================
interface ListData {
  listName: string;
  subscribers: number;
  change: number;
  changePct: string;
}

interface HistoryRecord {
  date: string;
  listName: string;
  subscribers: number;
}

interface DashboardData {
  summary: {
    totalNewsletters: number;
    totalDelivered: number;
    totalChange: number;
  };
  bigMovers: {
    listName: string;
    change: number;
    changePct: string;
    subscribers: number;
  }[];
  lists: ListData[];
  history?: HistoryRecord[];
  lastUpdated?: string;
}

// ============================================
// DEMO DATA - For testing
// ============================================
const generateDemoData = (): DashboardData => {
  const lists = [
    { listName: 'Human Times UK', subscribers: 45230, change: 1234, changePct: '2.8%' },
    { listName: 'Human Times US', subscribers: 38450, change: 892, changePct: '2.4%' },
    { listName: 'Human Times APAC', subscribers: 12340, change: -156, changePct: '-1.3%' },
    { listName: 'Human Times Middle East', subscribers: 8920, change: 445, changePct: '5.3%' },
    { listName: 'Education Slice', subscribers: 28900, change: 567, changePct: '2.0%' },
    { listName: 'Accountancy Slice', subscribers: 31200, change: -234, changePct: '-0.7%' },
    { listName: 'Legal Slice', subscribers: 19800, change: 890, changePct: '4.7%' },
    { listName: 'CFO Slice', subscribers: 15600, change: 234, changePct: '1.5%' },
    { listName: 'Risk Channel', subscribers: 11200, change: 123, changePct: '1.1%' },
    { listName: 'LGIU Australia', subscribers: 4500, change: 78, changePct: '1.8%' },
  ];

  const totalDelivered = lists.reduce((sum, l) => sum + l.subscribers, 0);
  const totalChange = lists.reduce((sum, l) => sum + l.change, 0);

  // Generate 8 weeks of historical data
  const history: HistoryRecord[] = [];
  const baseDate = new Date();
  
  lists.forEach(list => {
    for (let i = 7; i >= 0; i--) {
      const date = new Date(baseDate);
      date.setDate(date.getDate() - i * 7);
      const variance = Math.floor(Math.random() * 500) - 250;
      const historicalSubs = list.subscribers - (list.change * (i + 1)) + variance;
      history.push({
        date: date.toISOString().split('T')[0],
        listName: list.listName,
        subscribers: Math.max(0, historicalSubs),
      });
    }
  });

  return {
    summary: {
      totalNewsletters: lists.length,
      totalDelivered,
      totalChange,
    },
    bigMovers: lists.filter(l => Math.abs(parseFloat(l.changePct)) > 3),
    lists,
    history,
    lastUpdated: new Date().toISOString(),
  };
};

// ============================================
// COMPONENTS
// ============================================

const StatCard = ({ 
  title, 
  value, 
  change, 
  icon 
}: { 
  title: string; 
  value: string; 
  change?: { value: number; label: string }; 
  icon: React.ReactNode;
}) => (
  <div className="stat-card">
    <div className="stat-icon">{icon}</div>
    <div className="stat-content">
      <p className="stat-title">{title}</p>
      <p className="stat-value">{value}</p>
      {change && (
        <p className={`stat-change ${change.value >= 0 ? 'positive' : 'negative'}`}>
          {change.value >= 0 ? '↑' : '↓'} {Math.abs(change.value).toLocaleString()} {change.label}
        </p>
      )}
    </div>
  </div>
);

const BigMoverCard = ({ 
  listName, 
  change, 
  changePct, 
  subscribers,
  onClick
}: { 
  listName: string; 
  change: number; 
  changePct: string; 
  subscribers: number;
  onClick: () => void;
}) => (
  <div className={`mover-card ${change >= 0 ? 'positive' : 'negative'}`} onClick={onClick}>
    <div className="mover-header">
      <span className="mover-arrow">{change >= 0 ? '↑' : '↓'}</span>
      <span className="mover-pct">{changePct}</span>
    </div>
    <p className="mover-name">{listName}</p>
    <p className="mover-detail">
      {change >= 0 ? '+' : ''}{change.toLocaleString()} to {subscribers.toLocaleString()}
    </p>
  </div>
);

// Newsletter Detail Modal
const NewsletterModal = ({ 
  list, 
  history, 
  onClose 
}: { 
  list: ListData; 
  history: HistoryRecord[]; 
  onClose: () => void;
}) => {
  // Filter history for this specific list
  const listHistory = history
    .filter(h => h.listName === list.listName)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map(h => ({
      ...h,
      displayDate: new Date(h.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    }));

  // Calculate stats
  const oldestSubs = listHistory[0]?.subscribers || list.subscribers;
  const totalGrowth = list.subscribers - oldestSubs;
  const totalGrowthPct = ((totalGrowth / oldestSubs) * 100).toFixed(1);
  const avgWeeklyChange = listHistory.length > 1 
    ? Math.round(totalGrowth / (listHistory.length - 1)) 
    : list.change;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>
        
        <div className="modal-header">
          <h2>{list.listName}</h2>
          <p className="modal-subtitle">Historical Performance</p>
        </div>

        <div className="modal-stats">
          <div className="modal-stat">
            <span className="modal-stat-label">Current Subscribers</span>
            <span className="modal-stat-value">{list.subscribers.toLocaleString()}</span>
          </div>
          <div className="modal-stat">
            <span className="modal-stat-label">This Week</span>
            <span className={`modal-stat-value ${list.change >= 0 ? 'positive' : 'negative'}`}>
              {list.change >= 0 ? '+' : ''}{list.change.toLocaleString()} ({list.changePct})
            </span>
          </div>
          <div className="modal-stat">
            <span className="modal-stat-label">8-Week Growth</span>
            <span className={`modal-stat-value ${totalGrowth >= 0 ? 'positive' : 'negative'}`}>
              {totalGrowth >= 0 ? '+' : ''}{totalGrowth.toLocaleString()} ({totalGrowthPct}%)
            </span>
          </div>
          <div className="modal-stat">
            <span className="modal-stat-label">Avg Weekly Change</span>
            <span className={`modal-stat-value ${avgWeeklyChange >= 0 ? 'positive' : 'negative'}`}>
              {avgWeeklyChange >= 0 ? '+' : ''}{avgWeeklyChange.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="modal-chart">
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={listHistory} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="modalGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1a5f7a" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#1a5f7a" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8e8e8" />
              <XAxis 
                dataKey="displayDate" 
                tick={{ fill: '#666', fontSize: 12 }}
              />
              <YAxis 
                tick={{ fill: '#666', fontSize: 12 }}
                tickFormatter={(value) => `${(value / 1000).toFixed(1)}k`}
                domain={['dataMin - 500', 'dataMax + 500']}
              />
              <Tooltip 
                formatter={(value: number) => [value.toLocaleString(), 'Subscribers']}
                contentStyle={{ 
                  backgroundColor: '#fff', 
                  border: '1px solid #e8e8e8',
                  borderRadius: '8px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
                }}
              />
              <Area 
                type="monotone" 
                dataKey="subscribers" 
                stroke="#1a5f7a" 
                strokeWidth={3}
                fill="url(#modalGradient)" 
                dot={{ fill: '#1a5f7a', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, fill: '#1a5f7a' }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

const ListTable = ({ 
  lists, 
  onRowClick 
}: { 
  lists: ListData[]; 
  onRowClick: (list: ListData) => void;
}) => {
  const [sortField, setSortField] = useState<keyof ListData>('subscribers');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const sortedLists = [...lists].sort((a, b) => {
    let aVal = a[sortField];
    let bVal = b[sortField];
    
    if (sortField === 'changePct') {
      aVal = parseFloat(String(aVal)) || 0;
      bVal = parseFloat(String(bVal)) || 0;
    }
    
    if (sortDir === 'asc') {
      return aVal > bVal ? 1 : -1;
    }
    return aVal < bVal ? 1 : -1;
  });

  const handleSort = (field: keyof ListData) => {
    if (field === sortField) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const SortIcon = ({ field }: { field: keyof ListData }) => (
    <span className="sort-icon">
      {sortField === field ? (sortDir === 'asc' ? '▲' : '▼') : '⇅'}
    </span>
  );

  return (
    <div className="table-container">
      <table>
        <thead>
          <tr>
            <th onClick={() => handleSort('listName')}>
              List Name <SortIcon field="listName" />
            </th>
            <th onClick={() => handleSort('subscribers')}>
              Subscribers <SortIcon field="subscribers" />
            </th>
            <th onClick={() => handleSort('change')}>
              Change <SortIcon field="change" />
            </th>
            <th onClick={() => handleSort('changePct')}>
              % <SortIcon field="changePct" />
            </th>
          </tr>
        </thead>
        <tbody>
          {sortedLists.map((list, idx) => (
            <tr key={idx} onClick={() => onRowClick(list)} className="clickable-row">
              <td className="list-name-cell">
                {list.listName}
                <span className="row-hint">Click for history →</span>
              </td>
              <td className="number-cell">{list.subscribers.toLocaleString()}</td>
              <td className={`number-cell ${list.change >= 0 ? 'positive' : 'negative'}`}>
                {list.change >= 0 ? '↑' : '↓'} {Math.abs(list.change).toLocaleString()}
              </td>
              <td className={`number-cell ${list.change >= 0 ? 'positive' : 'negative'}`}>
                {list.changePct}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const TrendChart = ({ history, lists }: { history: HistoryRecord[]; lists: ListData[] }) => {
  // Aggregate total subscribers by date
  const aggregatedData = history.reduce((acc, record) => {
    const existing = acc.find(d => d.date === record.date);
    if (existing) {
      existing.total += record.subscribers;
    } else {
      acc.push({ date: record.date, total: record.subscribers });
    }
    return acc;
  }, [] as { date: string; total: number }[]);

  // Sort by date
  aggregatedData.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  // Format dates for display
  const chartData = aggregatedData.map(d => ({
    ...d,
    displayDate: new Date(d.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
  }));

  return (
    <div className="chart-container">
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="totalGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#1a5f7a" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#1a5f7a" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e8e8e8" />
          <XAxis 
            dataKey="displayDate" 
            tick={{ fill: '#666', fontSize: 12 }}
            tickLine={{ stroke: '#ccc' }}
          />
          <YAxis 
            tick={{ fill: '#666', fontSize: 12 }}
            tickLine={{ stroke: '#ccc' }}
            tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
          />
          <Tooltip 
            formatter={(value: number) => [value.toLocaleString(), 'Total Subscribers']}
            contentStyle={{ 
              backgroundColor: '#fff', 
              border: '1px solid #e8e8e8',
              borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)'
            }}
          />
          <Area 
            type="monotone" 
            dataKey="total" 
            stroke="#1a5f7a" 
            strokeWidth={3}
            fill="url(#totalGradient)" 
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

const ListTrendChart = ({ history }: { history: HistoryRecord[] }) => {
  // Get unique list names
  const listNames = [...new Set(history.map(h => h.listName))];
  
  // Pivot data for chart
  const dates = [...new Set(history.map(h => h.date))].sort();
  const chartData = dates.map(date => {
    const entry: Record<string, any> = { 
      date,
      displayDate: new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    };
    listNames.forEach(name => {
      const record = history.find(h => h.date === date && h.listName === name);
      entry[name] = record?.subscribers || 0;
    });
    return entry;
  });

  // Colors for different lists
  const colors = [
    '#1a5f7a', '#2ecc71', '#e74c3c', '#f39c12', '#9b59b6',
    '#3498db', '#1abc9c', '#e67e22', '#34495e', '#16a085'
  ];

  return (
    <div className="chart-container">
      <ResponsiveContainer width="100%" height={350}>
        <LineChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e8e8e8" />
          <XAxis 
            dataKey="displayDate" 
            tick={{ fill: '#666', fontSize: 11 }}
          />
          <YAxis 
            tick={{ fill: '#666', fontSize: 11 }}
            tickFormatter={(value) => `${(value / 1000).toFixed(0)}k`}
          />
          <Tooltip 
            formatter={(value: number, name: string) => [value.toLocaleString(), name]}
            contentStyle={{ 
              backgroundColor: '#fff', 
              border: '1px solid #e8e8e8',
              borderRadius: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              maxHeight: '200px',
              overflow: 'auto'
            }}
          />
          <Legend 
            wrapperStyle={{ paddingTop: '20px' }}
            iconType="circle"
          />
          {listNames.slice(0, 10).map((name, idx) => (
            <Line 
              key={name}
              type="monotone" 
              dataKey={name} 
              stroke={colors[idx % colors.length]}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

const WeeklyChangeChart = ({ lists }: { lists: ListData[] }) => {
  const chartData = [...lists]
    .sort((a, b) => b.change - a.change)
    .map(l => ({
      name: l.listName.length > 15 ? l.listName.substring(0, 15) + '...' : l.listName,
      fullName: l.listName,
      change: l.change,
      fill: l.change >= 0 ? '#2ecc71' : '#e74c3c'
    }));

  return (
    <div className="chart-container">
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 100, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e8e8e8" />
          <XAxis type="number" tick={{ fill: '#666', fontSize: 11 }} />
          <YAxis 
            dataKey="name" 
            type="category" 
            tick={{ fill: '#666', fontSize: 11 }}
            width={100}
          />
          <Tooltip 
            formatter={(value: number, name: string, props: any) => [
              `${value >= 0 ? '+' : ''}${value.toLocaleString()}`,
              props.payload.fullName
            ]}
            contentStyle={{ 
              backgroundColor: '#fff', 
              border: '1px solid #e8e8e8',
              borderRadius: '8px'
            }}
          />
          <Bar dataKey="change" radius={[0, 4, 4, 0]}>
            {chartData.map((entry, index) => (
              <rect key={`bar-${index}`} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

// ============================================
// MAIN DASHBOARD
// ============================================
export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'total' | 'individual' | 'changes'>('total');
  const [selectedList, setSelectedList] = useState<ListData | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (CONFIG.USE_DEMO_DATA || !CONFIG.WEBHOOK_URL) {
          // Use demo data
          await new Promise(resolve => setTimeout(resolve, 500)); // Simulate loading
          setData(generateDemoData());
        } else {
          // Fetch from webhook
          const response = await fetch(CONFIG.WEBHOOK_URL);
          if (!response.ok) throw new Error('Failed to fetch data');
          const result = await response.json();
          setData(result);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    // Set up auto-refresh if configured
    if (CONFIG.REFRESH_INTERVAL > 0) {
      const interval = setInterval(fetchData, CONFIG.REFRESH_INTERVAL);
      return () => clearInterval(interval);
    }
  }, []);

  if (loading) {
    return (
      <div className="loading-container">
        <div className="loader"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-container">
        <h2>Error Loading Dashboard</h2>
        <p>{error}</p>
        <button onClick={() => window.location.reload()}>Retry</button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <>
      <style jsx global>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap');
        
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        body {
          font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif;
          background: #f5f7fa;
          color: #2c3e50;
          line-height: 1.6;
        }

        .dashboard {
          min-height: 100vh;
        }

        /* Header */
        .header {
          background: linear-gradient(135deg, #1a2a3a 0%, #2c3e50 50%, #1a5f7a 100%);
          color: white;
          padding: 0;
          position: relative;
          overflow: hidden;
        }

        .header::before {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
          opacity: 0.5;
        }

        .header-content {
          max-width: 1400px;
          margin: 0 auto;
          padding: 40px 24px;
          position: relative;
          z-index: 1;
        }

        .header-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 20px;
        }

        .logo {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .logo-icon {
          width: 48px;
          height: 48px;
          background: rgba(255,255,255,0.15);
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
        }

        .logo-text {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 24px;
          font-weight: 700;
          letter-spacing: -0.5px;
        }

        .header h1 {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 36px;
          font-weight: 700;
          margin-bottom: 8px;
          letter-spacing: -1px;
        }

        .header-subtitle {
          opacity: 0.8;
          font-size: 16px;
        }

        .last-updated {
          background: rgba(255,255,255,0.1);
          padding: 8px 16px;
          border-radius: 20px;
          font-size: 13px;
          opacity: 0.9;
        }

        /* Main Content */
        .main-content {
          max-width: 1400px;
          margin: 0 auto;
          padding: 24px;
        }

        /* Stat Cards */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 20px;
          margin-top: -60px;
          margin-bottom: 32px;
          position: relative;
          z-index: 10;
        }

        .stat-card {
          background: white;
          border-radius: 16px;
          padding: 24px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.08);
          display: flex;
          align-items: flex-start;
          gap: 16px;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .stat-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 30px rgba(0,0,0,0.12);
        }

        .stat-icon {
          width: 56px;
          height: 56px;
          border-radius: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          background: linear-gradient(135deg, #1a5f7a 0%, #2ecc71 100%);
          color: white;
          flex-shrink: 0;
        }

        .stat-content {
          flex: 1;
        }

        .stat-title {
          font-size: 13px;
          color: #7f8c8d;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 4px;
        }

        .stat-value {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 32px;
          font-weight: 700;
          color: #2c3e50;
          line-height: 1.1;
        }

        .stat-change {
          font-size: 14px;
          font-weight: 600;
          margin-top: 6px;
        }

        .stat-change.positive { color: #27ae60; }
        .stat-change.negative { color: #e74c3c; }

        /* Section Cards */
        .section-card {
          background: white;
          border-radius: 16px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.06);
          margin-bottom: 24px;
          overflow: hidden;
        }

        .section-header {
          padding: 20px 24px;
          border-bottom: 1px solid #f0f0f0;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .section-title {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 18px;
          font-weight: 600;
          color: #2c3e50;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .section-title-icon {
          font-size: 20px;
        }

        .section-content {
          padding: 24px;
        }

        /* Big Movers */
        .movers-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }

        .mover-card {
          padding: 20px;
          border-radius: 12px;
          transition: transform 0.2s;
          cursor: pointer;
        }

        .mover-card:hover {
          transform: scale(1.02);
        }

        .mover-card.positive {
          background: linear-gradient(135deg, #d5f5e3 0%, #abebc6 100%);
          border: 1px solid #27ae60;
        }

        .mover-card.negative {
          background: linear-gradient(135deg, #fadbd8 0%, #f5b7b1 100%);
          border: 1px solid #e74c3c;
        }

        .mover-header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 8px;
        }

        .mover-arrow {
          font-size: 20px;
        }

        .mover-card.positive .mover-arrow { color: #27ae60; }
        .mover-card.negative .mover-arrow { color: #e74c3c; }

        .mover-pct {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 24px;
          font-weight: 700;
        }

        .mover-card.positive .mover-pct { color: #1e8449; }
        .mover-card.negative .mover-pct { color: #c0392b; }

        .mover-name {
          font-weight: 600;
          color: #2c3e50;
          margin-bottom: 4px;
        }

        .mover-detail {
          font-size: 13px;
          color: #5d6d7e;
        }

        /* Chart Tabs */
        .chart-tabs {
          display: flex;
          gap: 8px;
        }

        .chart-tab {
          padding: 8px 16px;
          border-radius: 8px;
          border: none;
          background: #f5f7fa;
          color: #5d6d7e;
          font-size: 13px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
        }

        .chart-tab:hover {
          background: #e8e8e8;
        }

        .chart-tab.active {
          background: #1a5f7a;
          color: white;
        }

        /* Charts */
        .chart-container {
          padding: 16px 0;
        }

        /* Table */
        .table-container {
          overflow-x: auto;
        }

        table {
          width: 100%;
          border-collapse: collapse;
        }

        th {
          text-align: left;
          padding: 14px 16px;
          background: #f8f9fa;
          font-size: 12px;
          font-weight: 600;
          color: #5d6d7e;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          cursor: pointer;
          user-select: none;
          transition: background 0.2s;
        }

        th:hover {
          background: #e8e8e8;
        }

        .sort-icon {
          margin-left: 6px;
          opacity: 0.5;
        }

        td {
          padding: 14px 16px;
          border-bottom: 1px solid #f0f0f0;
        }

        tr.clickable-row {
          cursor: pointer;
          transition: background 0.2s;
        }

        tr.clickable-row:hover {
          background: #f0f7ff;
        }

        .list-name-cell {
          font-weight: 500;
          color: #2c3e50;
          position: relative;
        }

        .row-hint {
          font-size: 11px;
          color: #1a5f7a;
          margin-left: 10px;
          opacity: 0;
          transition: opacity 0.2s;
        }

        tr.clickable-row:hover .row-hint {
          opacity: 1;
        }

        .number-cell {
          text-align: right;
          font-family: 'Space Grotesk', sans-serif;
          font-weight: 500;
        }

        .number-cell.positive { color: #27ae60; }
        .number-cell.negative { color: #e74c3c; }

        /* Modal */
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.6);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 20px;
          animation: fadeIn 0.2s ease;
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .modal-content {
          background: white;
          border-radius: 20px;
          width: 100%;
          max-width: 700px;
          max-height: 90vh;
          overflow-y: auto;
          position: relative;
          animation: slideUp 0.3s ease;
        }

        @keyframes slideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }

        .modal-close {
          position: absolute;
          top: 16px;
          right: 16px;
          width: 36px;
          height: 36px;
          border: none;
          background: #f5f7fa;
          border-radius: 50%;
          font-size: 24px;
          color: #5d6d7e;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.2s;
        }

        .modal-close:hover {
          background: #e8e8e8;
          color: #2c3e50;
        }

        .modal-header {
          padding: 24px 24px 16px;
          border-bottom: 1px solid #f0f0f0;
        }

        .modal-header h2 {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 24px;
          font-weight: 700;
          color: #2c3e50;
          margin-bottom: 4px;
        }

        .modal-subtitle {
          color: #7f8c8d;
          font-size: 14px;
        }

        .modal-stats {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 16px;
          padding: 20px 24px;
          background: #f8f9fa;
        }

        .modal-stat {
          display: flex;
          flex-direction: column;
        }

        .modal-stat-label {
          font-size: 12px;
          color: #7f8c8d;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 4px;
        }

        .modal-stat-value {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 20px;
          font-weight: 700;
          color: #2c3e50;
        }

        .modal-stat-value.positive { color: #27ae60; }
        .modal-stat-value.negative { color: #e74c3c; }

        .modal-chart {
          padding: 24px;
        }

        /* No Movers */
        .no-movers {
          text-align: center;
          padding: 40px;
          color: #7f8c8d;
        }

        /* Loading */
        .loading-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100vh;
          gap: 20px;
        }

        .loader {
          width: 48px;
          height: 48px;
          border: 4px solid #f0f0f0;
          border-top-color: #1a5f7a;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        /* Error */
        .error-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100vh;
          gap: 16px;
          text-align: center;
          padding: 24px;
        }

        .error-container button {
          padding: 12px 24px;
          background: #1a5f7a;
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 500;
        }

        /* Responsive */
        @media (max-width: 768px) {
          .header h1 {
            font-size: 28px;
          }

          .stats-grid {
            grid-template-columns: 1fr;
            margin-top: -40px;
          }

          .header-top {
            flex-direction: column;
            gap: 16px;
          }

          .chart-tabs {
            flex-wrap: wrap;
          }

          .movers-grid {
            grid-template-columns: 1fr;
          }

          .modal-stats {
            grid-template-columns: 1fr;
          }

          .row-hint {
            display: none;
          }
        }
      `}</style>

      <div className="dashboard">
        {/* Header */}
        <header className="header">
          <div className="header-content">
            <div className="header-top">
              <div className="logo">
                <div className="logo-icon">📊</div>
                <span className="logo-text">Industry Slice</span>
              </div>
              {data.lastUpdated && (
                <div className="last-updated">
                  Last updated: {new Date(data.lastUpdated).toLocaleString('en-GB', {
                    dateStyle: 'medium',
                    timeStyle: 'short'
                  })}
                </div>
              )}
            </div>
            <h1>Audience Dashboard</h1>
            <p className="header-subtitle">Weekly subscriber metrics across all newsletters</p>
          </div>
        </header>

        {/* Main Content */}
        <main className="main-content">
          {/* Stats Cards */}
          <div className="stats-grid">
            <StatCard
              title="Total Newsletters"
              value={data.summary.totalNewsletters.toString()}
              icon="📧"
            />
            <StatCard
              title="Total Subscribers"
              value={data.summary.totalDelivered.toLocaleString()}
              change={{ value: data.summary.totalChange, label: 'this week' }}
              icon="👥"
            />
          </div>

          {/* Big Movers */}
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">
                <span className="section-title-icon">🚀</span>
                Significant Changes (&gt;3%)
              </h2>
            </div>
            <div className="section-content">
              {data.bigMovers.length > 0 ? (
                <div className="movers-grid">
                  {data.bigMovers.map((mover, idx) => (
                    <BigMoverCard 
                      key={idx} 
                      {...mover} 
                      onClick={() => setSelectedList(data.lists.find(l => l.listName === mover.listName) || null)}
                    />
                  ))}
                </div>
              ) : (
                <div className="no-movers">
                  <p>No significant changes this week. All lists are within normal range.</p>
                </div>
              )}
            </div>
          </div>

          {/* Historical Trends */}
          {data.history && data.history.length > 0 && (
            <div className="section-card">
              <div className="section-header">
                <h2 className="section-title">
                  <span className="section-title-icon">📈</span>
                  Historical Trends
                </h2>
                <div className="chart-tabs">
                  <button 
                    className={`chart-tab ${activeTab === 'total' ? 'active' : ''}`}
                    onClick={() => setActiveTab('total')}
                  >
                    Total Growth
                  </button>
                  <button 
                    className={`chart-tab ${activeTab === 'individual' ? 'active' : ''}`}
                    onClick={() => setActiveTab('individual')}
                  >
                    By Newsletter
                  </button>
                  <button 
                    className={`chart-tab ${activeTab === 'changes' ? 'active' : ''}`}
                    onClick={() => setActiveTab('changes')}
                  >
                    Weekly Changes
                  </button>
                </div>
              </div>
              <div className="section-content">
                {activeTab === 'total' && (
                  <TrendChart history={data.history} lists={data.lists} />
                )}
                {activeTab === 'individual' && (
                  <ListTrendChart history={data.history} />
                )}
                {activeTab === 'changes' && (
                  <WeeklyChangeChart lists={data.lists} />
                )}
              </div>
            </div>
          )}

          {/* All Lists Table */}
          <div className="section-card">
            <div className="section-header">
              <h2 className="section-title">
                <span className="section-title-icon">📋</span>
                All Newsletters
              </h2>
            </div>
            <div className="section-content">
              <ListTable 
                lists={data.lists} 
                onRowClick={(list) => setSelectedList(list)}
              />
            </div>
          </div>
        </main>

        {/* Newsletter Detail Modal */}
        {selectedList && data.history && (
          <NewsletterModal 
            list={selectedList}
            history={data.history}
            onClose={() => setSelectedList(null)}
          />
        )}
      </div>
    </>
  );
}
