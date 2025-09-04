import { useEffect, useState } from 'react';
import { useMilestonesStore } from '../state/store';
import { apiFetch } from '../lib/fetchGuard';
import type { Milestone } from '../lib/types';
import StatusChip from '../components/StatusChip';

export default function Milestones() {
  const { milestones, setMilestones, updateMilestone } = useMilestonesStore();
  const [isLoading, setLoading] = useState(false);
  const [newMilestone, setNewMilestone] = useState({
    title: '',
    description: '',
    source_of_truth: '',
  });
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    fetchMilestones();
  }, []);

  const fetchMilestones = async () => {
    try {
      const data = await apiFetch<Milestone[]>('/milestones');
      if (data) {
        setMilestones(data);
      }
    } catch (error) {
      console.error('Failed to fetch milestones:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMilestone.title.trim() || isLoading) return;

    setLoading(true);
    try {
      const created = await apiFetch<Milestone>('/milestones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newMilestone),
      });

      if (created) {
        setMilestones([created, ...milestones]);
        setNewMilestone({ title: '', description: '', source_of_truth: '' });
        setShowForm(false);
      }
    } catch (error) {
      console.error('Failed to create milestone:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (id: number, status: string) => {
    try {
      const updated = await apiFetch<Milestone>(`/milestones/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });

      if (updated) {
        updateMilestone(id, updated);
      }
    } catch (error) {
      console.error('Failed to update milestone:', error);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Milestones
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Track project milestones with source-of-truth validation
          </p>
        </div>
        <button
          data-testid="new-milestone-button"
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium"
        >
          {showForm ? 'Cancel' : 'New Milestone'}
        </button>
      </div>

      {/* New Milestone Form */}
      {showForm && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Title
              </label>
              <input
                type="text"
                value={newMilestone.title}
                onChange={(e) => setNewMilestone({ ...newMilestone, title: e.target.value })}
                placeholder="Milestone title..."
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                disabled={isLoading}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Description
              </label>
              <textarea
                value={newMilestone.description}
                onChange={(e) => setNewMilestone({ ...newMilestone, description: e.target.value })}
                placeholder="Detailed description..."
                rows={3}
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white resize-none"
                disabled={isLoading}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Source of Truth
              </label>
              <input
                type="url"
                value={newMilestone.source_of_truth}
                onChange={(e) => setNewMilestone({ ...newMilestone, source_of_truth: e.target.value })}
                placeholder="https://example.com/proof"
                className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                disabled={isLoading}
              />
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
                disabled={isLoading}
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="submit-milestone-button"
                disabled={!newMilestone.title.trim() || isLoading}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-md"
              >
                {isLoading ? 'Creating...' : 'Create Milestone'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Milestones List */}
      <div className="space-y-4">
        {milestones.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
            <div className="text-4xl mb-4">🎯</div>
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
              No milestones yet
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              Create your first milestone to start tracking progress
            </p>
            <button
              data-testid="empty-state-create-button"
              onClick={() => setShowForm(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md font-medium"
            >
              Create Milestone
            </button>
          </div>
        ) : (
          milestones.map((milestone) => (
            <div
              key={milestone.id}
              className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                      {milestone.title}
                    </h3>
                    <StatusChip status={milestone.status as any} />
                  </div>

                  {milestone.description && (
                    <p className="text-gray-600 dark:text-gray-400 mb-3">
                      {milestone.description}
                    </p>
                  )}

                  <div className="flex items-center space-x-6 text-sm text-gray-500 dark:text-gray-400">
                    <span>Created: {formatDate(milestone.created_at)}</span>
                    {milestone.updated_at !== milestone.created_at && (
                      <span>Updated: {formatDate(milestone.updated_at)}</span>
                    )}
                    {milestone.source_of_truth && (
                      <a
                        href={milestone.source_of_truth}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Source of Truth →
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2 ml-4">
                  <select
                    value={milestone.status}
                    onChange={(e) => handleStatusUpdate(milestone.id, e.target.value)}
                    className="text-sm p-2 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="blocked">Blocked</option>
                  </select>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}