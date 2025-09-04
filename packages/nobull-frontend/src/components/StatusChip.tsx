interface StatusChipProps {
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  className?: string;
}

export default function StatusChip({ status, className = '' }: StatusChipProps) {
  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'completed':
        return {
          emoji: '✅',
          label: 'Completed',
          bgColor: 'bg-green-100 dark:bg-green-900',
          textColor: 'text-green-800 dark:text-green-200',
        };
      case 'in_progress':
        return {
          emoji: '⏳',
          label: 'In Progress',
          bgColor: 'bg-yellow-100 dark:bg-yellow-900',
          textColor: 'text-yellow-800 dark:text-yellow-200',
        };
      case 'blocked':
        return {
          emoji: '🚫',
          label: 'Blocked',
          bgColor: 'bg-red-100 dark:bg-red-900',
          textColor: 'text-red-800 dark:text-red-200',
        };
      case 'pending':
      default:
        return {
          emoji: '⏸️',
          label: 'Pending',
          bgColor: 'bg-gray-100 dark:bg-gray-700',
          textColor: 'text-gray-800 dark:text-gray-200',
        };
    }
  };

  const config = getStatusConfig(status);

  return (
    <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-medium ${config.bgColor} ${config.textColor} ${className}`}>
      <span>{config.emoji}</span>
      <span>{config.label}</span>
    </span>
  );
}