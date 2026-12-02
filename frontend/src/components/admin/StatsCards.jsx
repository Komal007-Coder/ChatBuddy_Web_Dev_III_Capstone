import { Activity, MessageSquare, MessagesSquare, Users } from "lucide-react";

export default function StatsCards({ stats }) {
  if (!stats) return null;

  const cards = [
    {
      label: "Total Users",
      value: stats.totalUsers ?? 0,
      sub: `${stats.adminUsers ?? 0} admins · ${stats.inactiveUsers ?? 0} inactive`,
      icon: Users,
      accent: "emerald",
    },
    {
      label: "Active Users",
      value: stats.activeUsers ?? 0,
      sub: `${stats.onlineUsers ?? 0} currently online`,
      icon: Activity,
      accent: "teal",
    },
    {
      label: "Total Chats",
      value: stats.totalChats ?? 0,
      sub: `${stats.privateChats ?? 0} private · ${stats.groupChats ?? 0} groups`,
      icon: MessagesSquare,
      accent: "sky",
    },
    {
      label: "Total Messages",
      value: stats.totalMessages ?? 0,
      sub: `${stats.messagesToday ?? 0} sent today`,
      icon: MessageSquare,
      accent: "violet",
    },
  ];

  return (
    <div className="cb-stats-grid">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.label} className={`cb-stat-card accent-${card.accent}`}>
            <div className="cb-stat-top">
              <span className="cb-stat-label">{card.label}</span>
              <div className="cb-stat-icon">
                <Icon size={20} />
              </div>
            </div>
            <div className="cb-stat-value">{card.value}</div>
            <div className="cb-stat-sub">{card.sub}</div>
          </div>
        );
      })}
    </div>
  );
}
