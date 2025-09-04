import type { Claim } from '../lib/types';

interface EvidenceListProps {
  claims: Claim[];
}

export default function EvidenceList({ claims }: EvidenceListProps) {
  if (!claims || claims.length === 0) {
    return (
      <div className="text-gray-500 dark:text-gray-400 text-sm italic">
        No evidence provided
      </div>
    );
  }

  const getEvidenceIcon = (type: string) => {
    switch (type) {
      case 'citation': return '📄';
      case 'http': return '🌐';
      case 'artifact': return '📎';
      default: return '❓';
    }
  };

  const getEvidenceColor = (type: string) => {
    switch (type) {
      case 'citation': return 'text-blue-600 dark:text-blue-400';
      case 'http': return 'text-green-600 dark:text-green-400';
      case 'artifact': return 'text-purple-600 dark:text-purple-400';
      default: return 'text-gray-600 dark:text-gray-400';
    }
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
        Evidence ({claims.length})
      </h3>
      <div className="space-y-2">
        {claims.map((claim, index) => (
          <div 
            key={index}
            className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 bg-gray-50 dark:bg-gray-800"
          >
            <div className="flex items-start space-x-3">
              <span className="text-lg flex-shrink-0 mt-0.5">
                {getEvidenceIcon(claim.evidence?.type || 'unknown')}
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                  {claim.statement}
                </div>
                
                {claim.evidence && (
                  <div className="space-y-1">
                    <div className={`text-xs font-medium uppercase tracking-wide ${getEvidenceColor(claim.evidence.type)}`}>
                      {claim.evidence.type}
                    </div>
                    
                    {claim.evidence.type === 'http' && claim.evidence.url && (
                      <a 
                        href={claim.evidence.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-600 dark:text-blue-400 hover:underline break-all"
                      >
                        {claim.evidence.url}
                      </a>
                    )}
                    
                    {claim.evidence.type === 'citation' && claim.evidence.source && (
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        Source: {claim.evidence.source}
                      </div>
                    )}
                    
                    {claim.evidence.type === 'artifact' && claim.evidence.path && (
                      <div className="text-sm text-gray-600 dark:text-gray-400 font-mono">
                        {claim.evidence.path}
                      </div>
                    )}
                    
                    {claim.evidence.description && (
                      <div className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                        {claim.evidence.description}
                      </div>
                    )}
                  </div>
                )}
                
                {!claim.evidence && (
                  <div className="text-xs text-red-600 dark:text-red-400">
                    No evidence provided
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}