import { useUIStore } from '../state/store';

export default function RedBanner() {
  const { banner412, setBanner412 } = useUIStore();

  if (!banner412.visible) {
    return null;
  }

  return (
    <div 
      data-testid="banner-412"
      className="bg-red-600 text-white px-4 py-3 shadow-sm"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <span className="text-xl">⚠️</span>
          <div>
            <div className="font-semibold">Unproven Content Blocked (HTTP 412)</div>
            <div className="text-red-100 text-sm">{banner412.message}</div>
          </div>
        </div>
        <button
          onClick={() => setBanner412(false)}
          className="text-red-100 hover:text-white text-xl"
          title="Dismiss"
        >
          ×
        </button>
      </div>
    </div>
  );
}