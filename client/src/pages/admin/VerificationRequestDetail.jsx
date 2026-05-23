import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  approveVerificationRequest,
  fetchVerificationRequestDetail,
  rejectVerificationRequest,
  updateVerificationAdminNotes,
} from '../../services/api';

export default function VerificationRequestDetail() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { requestId } = useParams();
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [adminNotes, setAdminNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);

  const loadRequestDetail = useCallback(async () => {
    try {
      setLoading(true);
      const data = await fetchVerificationRequestDetail(requestId);
      setRequest(data);
      setAdminNotes(data.admin_notes || '');
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    if (authLoading) return;
    if (user?.role !== 'admin') {
      navigate('/', { replace: true });
      return;
    }

    loadRequestDetail();
  }, [authLoading, user, navigate, loadRequestDetail]);

  const handleApprove = async () => {
    try {
      setActionLoading(true);
      await approveVerificationRequest(requestId, { admin_notes: adminNotes });
      await loadRequestDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      setError('Please provide a rejection reason');
      return;
    }

    try {
      setActionLoading(true);
      await rejectVerificationRequest(requestId, {
        rejection_reason: rejectionReason,
        admin_notes: adminNotes,
      });
      setShowRejectModal(false);
      await loadRequestDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveNotes = async () => {
    try {
      setActionLoading(true);
      await updateVerificationAdminNotes(requestId, adminNotes);
      await loadRequestDetail();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadgeColor = (status) => {
    if (status === 'approved') return 'bg-green-100 text-green-800';
    if (status === 'rejected') return 'bg-red-100 text-red-800';
    return 'bg-yellow-100 text-yellow-800';
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const documents = request?.documents || [];
  const store = request?.stores?.[0] || request?.store;

  if (authLoading || loading) return <div className="text-center py-8">Loading request details...</div>;
  if (error && !request) return <div className="text-red-600 p-4 bg-red-50 rounded">{error}</div>;
  if (!request) return <div className="text-center py-8">Request not found</div>;

  return (
    <div>
      <button
        type="button"
        onClick={() => navigate('/admin/verification-requests?status=pending')}
        className="text-emerald-800 hover:text-emerald-950 mb-6 font-medium"
      >
        Back to Requests
      </button>

      {error && <div className="text-red-600 p-4 bg-red-50 rounded mb-6">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white p-6 rounded-lg shadow border border-emerald-100">
            <div className="flex justify-between items-start gap-4 mb-4">
              <div>
                <h1 className="text-2xl font-bold text-emerald-950">{store?.name || request.partner?.business_name || 'Store Verification'}</h1>
                <p className="text-gray-600">{store?.address || request.partner?.address || 'No address provided'}</p>
              </div>
              <span className={`px-4 py-2 rounded-full font-semibold ${getStatusBadgeColor(request.status)}`}>
                {request.status.charAt(0).toUpperCase() + request.status.slice(1)}
              </span>
            </div>
            <p className="text-sm text-gray-600">Category: {store?.category || 'N/A'}</p>
            <p className="text-sm text-gray-600">Contact: {store?.contact?.email || request.partner?.business_email || 'N/A'}</p>
          </section>

          <section className="bg-white p-6 rounded-lg shadow border border-emerald-100">
            <h2 className="text-xl font-bold mb-4 text-emerald-950">Partner Details</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Info label="Business Name" value={request.partner?.business_name} />
              <Info label="Business Email" value={request.partner?.business_email} />
              <Info label="Business Phone" value={request.partner?.business_phone} />
              <Info label="Verification Status" value={request.partner?.verification_status} />
              <Info label="User Name" value={request.user?.name} />
              <Info label="User Email" value={request.user?.email} />
            </div>
          </section>

          <section className="bg-white p-6 rounded-lg shadow border border-emerald-100">
            <h2 className="text-xl font-bold mb-4 text-emerald-950">Documents ({documents.length})</h2>
            {documents.length > 0 ? (
              <div className="space-y-3">
                {documents.map((doc) => (
                  <div key={doc._id} className="border border-emerald-100 p-4 rounded hover:bg-emerald-50">
                    <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-3">
                      <div>
                        <p className="font-semibold">{doc.filename || doc.type || 'Document'}</p>
                        <p className="text-sm text-gray-600">Type: {doc.type || 'N/A'}</p>
                        {doc.input_value && <p className="text-sm text-gray-600">Value: {doc.input_value}</p>}
                        <p className="text-sm text-gray-500">Uploaded: {formatDate(doc.uploaded_at)}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(doc.links?.length ? doc.links : [doc.url]).filter(Boolean).map((link, index) => (
                          <a
                            key={link}
                            href={link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 bg-emerald-100 text-emerald-800 rounded hover:bg-emerald-200 transition text-sm font-medium"
                          >
                            View {doc.links?.length > 1 ? index + 1 : ''}
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-600">No documents uploaded for this store.</p>
            )}
          </section>

          <section className="bg-white p-6 rounded-lg shadow border border-emerald-100">
            <h2 className="text-xl font-bold mb-4 text-emerald-950">Admin Notes</h2>
            <textarea
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Add notes about this verification..."
              className="w-full p-3 border border-emerald-200 rounded focus:ring-2 focus:ring-emerald-700 focus:border-transparent"
              rows="4"
            />
            <button
              type="button"
              onClick={handleSaveNotes}
              disabled={actionLoading}
              className="mt-3 px-4 py-2 bg-emerald-900 text-white rounded hover:bg-emerald-950 transition disabled:opacity-50"
            >
              Save Notes
            </button>
          </section>

          {request.status === 'rejected' && request.rejection_reason && (
            <section className="bg-red-50 p-6 rounded-lg border border-red-200">
              <h2 className="text-lg font-bold text-red-800 mb-2">Rejection Reason</h2>
              <p className="text-red-700">{request.rejection_reason}</p>
            </section>
          )}
        </div>

        <aside className="bg-white p-6 rounded-lg shadow h-fit sticky top-4 border border-emerald-100">
          <h2 className="text-lg font-bold mb-4 text-emerald-950">Actions</h2>
          {request.status === 'pending' ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleApprove}
                disabled={actionLoading}
                className="w-full px-4 py-3 bg-emerald-900 text-white rounded font-semibold hover:bg-emerald-950 transition disabled:opacity-50"
              >
                {actionLoading ? 'Processing...' : 'Approve Store'}
              </button>
              <button
                type="button"
                onClick={() => setShowRejectModal(true)}
                disabled={actionLoading}
                className="w-full px-4 py-3 bg-red-600 text-white rounded font-semibold hover:bg-red-700 transition disabled:opacity-50"
              >
                Reject Store
              </button>
            </div>
          ) : (
            <p className="text-gray-600 font-semibold">Store is {request.status}</p>
          )}

          <div className="mt-6 pt-6 border-t text-sm text-gray-600 space-y-2">
            <p><strong>Submitted:</strong> {formatDate(request.created_at)}</p>
            <p><strong>Updated:</strong> {formatDate(request.updated_at)}</p>
            {request.verified_at && <p><strong>Reviewed:</strong> {formatDate(request.verified_at)}</p>}
          </div>
        </aside>
      </div>

      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4 border border-emerald-100">
            <h2 className="text-xl font-bold mb-4 text-emerald-950">Reject Store</h2>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Enter rejection reason..."
              className="w-full p-3 border border-gray-300 rounded focus:ring-2 focus:ring-red-500 focus:border-transparent mb-4"
              rows="4"
            />
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleReject}
                disabled={actionLoading}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition disabled:opacity-50"
              >
                {actionLoading ? 'Processing...' : 'Confirm Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <p className="text-gray-600 text-sm">{label}</p>
      <p className="font-semibold">{value || 'N/A'}</p>
    </div>
  );
}
