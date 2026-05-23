import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { fetchVerificationRequests } from '../../services/api';

export default function VerificationRequestsList() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState(searchParams.get('status') || 'pending');

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchVerificationRequests({ status: filter || undefined });
      setRequests(data.requests || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    if (authLoading) return;
    if (user?.role !== 'admin') {
      navigate('/', { replace: true });
      return;
    }

    loadRequests();
  }, [authLoading, user, navigate, loadRequests]);

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    if (newFilter) setSearchParams({ status: newFilter });
    else setSearchParams({});
  };

  const getStatusBadgeColor = (status) => {
    if (status === 'approved') return 'bg-green-100 text-green-800';
    if (status === 'rejected') return 'bg-red-100 text-red-800';
    return 'bg-yellow-100 text-yellow-800';
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (authLoading || loading) return <div className="text-center py-8">Loading verification requests...</div>;
  if (error) return <div className="text-red-600 p-4 bg-red-50 rounded">{error}</div>;

  return (
    <div>
      <h1 className="text-3xl font-bold mb-6 text-emerald-950">Store Verification</h1>

      <div className="mb-6 flex flex-wrap gap-2">
        {[
          ['pending', 'Pending'],
          ['approved', 'Approved'],
          ['rejected', 'Rejected'],
          ['', 'All'],
        ].map(([value, label]) => (
          <button
            key={label}
            type="button"
            onClick={() => handleFilterChange(value)}
            className={`px-4 py-2 rounded transition ${
              filter === value ? 'bg-emerald-900 text-white' : 'bg-emerald-100 text-emerald-950 hover:bg-emerald-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto bg-white rounded-lg shadow border border-emerald-100">
        <table className="w-full">
          <thead className="bg-emerald-950 border-b border-emerald-900">
            <tr>
              <th className="px-6 py-3 text-left text-sm font-semibold text-emerald-50">Store</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-emerald-50">Partner</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-emerald-50">Status</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-emerald-50">Documents</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-emerald-50">Submitted</th>
              <th className="px-6 py-3 text-left text-sm font-semibold text-emerald-50">Actions</th>
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 ? (
              <tr>
                <td colSpan="6" className="px-6 py-8 text-center text-gray-500">
                  No stores found for this filter
                </td>
              </tr>
            ) : (
              requests.map((request) => (
                <tr key={request._id} className="border-b border-emerald-50 hover:bg-emerald-50 transition">
                  <td className="px-6 py-4">
                    <p className="font-semibold text-gray-900">{request.store?.name || 'Unnamed store'}</p>
                    <p className="text-sm text-gray-500">{request.store?.address || 'No address'}</p>
                  </td>
                  <td className="px-6 py-4">
                    <p className="text-sm font-medium text-gray-800">{request.partner?.business_name || 'No partner found'}</p>
                    <p className="text-sm text-gray-600">{request.partner?.business_email || ''}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeColor(request.status)}`}>
                      {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm text-gray-600">{request.document_count || 0} files</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm text-gray-600">{formatDate(request.created_at)}</span>
                  </td>
                  <td className="px-6 py-4">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/verification-requests/${request._id}`)}
                      className="px-4 py-2 bg-emerald-900 text-white text-sm rounded hover:bg-emerald-950 transition"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
