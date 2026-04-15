import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Mail,
  Phone,
  MapPin,
  Clock,
  FileText,
  Save,
  Plus,
  Loader2,
  Building2,
  Image as ImageIcon,
} from 'lucide-react';
import {
  getPartnerStoreProfile,
  updatePartnerStoreProfile,
  uploadToCloudinary,
  upsertStoreDocument,
  addMenuImages,
  removeMenuImage,
  uploadStoreMedia,
  deleteStoreMedia,
} from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const defaultOpenHours = () =>
  Object.fromEntries(DAYS.map((d) => [d, { open: '', close: '' }]));

export default function StoreProfile() {
  const { storeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const [store, setStore] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [formData, setFormData] = useState({
    contact: { email: '', phone: '' },
    description: '',
    address: '',
    location: { type: 'Point', coordinates: [0, 0] },
    pickup_defaults: {
      location: '',
      time_slots: [],
      instructions: '',
    },
    open_hours: defaultOpenHours(),
  });
  const [docErrors, setDocErrors] = useState({});
  const [docUploading, setDocUploading] = useState({});
  const [newSlot, setNewSlot] = useState('');
  const [activeSection, setActiveSection] = useState(null);
  const [storeMediaUploading, setStoreMediaUploading] = useState(false);
  const [storeMediaError, setStoreMediaError] = useState('');
  const storeMediaInputRef = useRef(null);

  const isRestaurant = location.pathname.includes('/restaurants/');
  const backBase = isRestaurant ? '/partners/restaurants' : '/partners/stores';
  const backPath = `${backBase}/${storeId}/items`;

  useEffect(() => {
    const fetchStore = async () => {
      if (authLoading) return;
      if (!user) {
        navigate('/login');
        return;
      }
      try {
        const res = await getPartnerStoreProfile(storeId);
        const s = res?.store;
        if (!s) {
          navigate(backBase);
          return;
        }
        setStore(s);

        const coords = s.location?.coordinates || [0, 0];
        const openHours = s.open_hours || {};
        const hours = defaultOpenHours();
        DAYS.forEach((d) => {
          const h = openHours[d];
          if (h && typeof h === 'object') {
            hours[d] = { open: h.open || h.start || '', close: h.close || h.end || '' };
          } else if (typeof h === 'string' && h.includes('-')) {
            const [open, close] = h.split('-').map((x) => x.trim());
            hours[d] = { open: open || '', close: close || '' };
          }
        });

        setFormData({
          contact: s.contact || { email: '', phone: '' },
          description: s.description || '',
          address: s.address || '',
          location: {
            type: 'Point',
            coordinates: [coords[0] || 0, coords[1] || 0],
          },
          pickup_defaults: {
            location: s.pickup_defaults?.location || s.address || '',
            time_slots: s.pickup_defaults?.time_slots || [],
            instructions: s.pickup_defaults?.instructions || '',
          },
          open_hours: hours,
        });
      } catch (err) {
        console.error(err);
        navigate(backBase);
      } finally {
        setLoading(false);
      }
    };
    fetchStore();
  }, [storeId, user, authLoading, navigate, backBase]);

  const handleSave = async () => {
    setErrors({});
    setSaving(true);
    try {
      const openHoursPayload = {};
      DAYS.forEach((d) => {
        const { open, close } = formData.open_hours[d];
        if (open && close) openHoursPayload[d] = { open, close };
      });

      await updatePartnerStoreProfile(storeId, {
        contact: formData.contact,
        description: formData.description,
        address: formData.address,
        location: formData.location,
        open_hours: openHoursPayload,
        pickup_defaults: formData.pickup_defaults,
      });
      const res = await getPartnerStoreProfile(storeId);
      setStore(res?.store);
      setActiveSection(null);
    } catch (err) {
      setErrors({
        submit:
          err.response?.data?.message || err.response?.data?.error || 'Failed to save',
      });
    } finally {
      setSaving(false);
    }
  };

  const getDocByType = (type) =>
    store?.documents?.find((d) => d.type === type) || null;

  const handleDocUpload = async (docType, file, inputValue) => {
    setDocErrors((e) => ({ ...e, [docType]: null }));
    setDocUploading((u) => ({ ...u, [docType]: true }));
    try {
      const uploadRes = await uploadToCloudinary(file);
      const url = uploadRes.data?.url;
      if (!url) throw new Error('Upload failed');
      await upsertStoreDocument(storeId, {
        type: docType,
        link: url,
        input_value: inputValue || '',
      });
      const res = await getPartnerStoreProfile(storeId);
      setStore(res?.store);
    } catch (err) {
      setDocErrors((e) => ({
        ...e,
        [docType]: err.response?.data?.message || err.response?.data?.error || 'Upload failed',
      }));
    } finally {
      setDocUploading((u) => ({ ...u, [docType]: false }));
    }
  };

  const handleMenuImagesUpload = async (files) => {
    setDocErrors((e) => ({ ...e, menu_and_food_images: null }));
    setDocUploading((u) => ({ ...u, menu_and_food_images: true }));
    try {
      await addMenuImages(storeId, files);
      const res = await getPartnerStoreProfile(storeId);
      setStore(res?.store);
    } catch (err) {
      setDocErrors((e) => ({
        ...e,
        menu_and_food_images:
          err.response?.data?.message || err.response?.data?.error || 'Upload failed',
      }));
    } finally {
      setDocUploading((u) => ({ ...u, menu_and_food_images: false }));
    }
  };

  const handleRemoveMenuImage = async (link) => {
    try {
      await removeMenuImage(storeId, link);
      const res = await getPartnerStoreProfile(storeId);
      setStore(res?.store);
    } catch (err) {
      setDocErrors((e) => ({
        ...e,
        menu_and_food_images: err.response?.data?.message || 'Failed to remove',
      }));
    }
  };

  const handleStoreMediaUpload = async () => {
    setStoreMediaError('');
    const files = storeMediaInputRef.current?.files;
    if (!files || files.length === 0) {
      setStoreMediaError('Select at least one image to upload');
      return;
    }
    setStoreMediaUploading(true);
    try {
      await uploadStoreMedia(storeId, Array.from(files));
      const res = await getPartnerStoreProfile(storeId);
      setStore(res?.store);
      if (storeMediaInputRef.current) storeMediaInputRef.current.value = '';
    } catch (err) {
      setStoreMediaError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          'Failed to upload images',
      );
    } finally {
      setStoreMediaUploading(false);
    }
  };

  const handleRemoveStoreMedia = async (link) => {
    setStoreMediaError('');
    try {
      await deleteStoreMedia(storeId, link);
      const res = await getPartnerStoreProfile(storeId);
      setStore(res?.store);
    } catch (err) {
      setStoreMediaError(
        err?.response?.data?.message ||
          err?.response?.data?.error ||
          'Failed to remove image',
      );
    }
  };

  const addPickupSlot = () => {
    if (newSlot.trim()) {
      setFormData((prev) => ({
        ...prev,
        pickup_defaults: {
          ...prev.pickup_defaults,
          time_slots: [...prev.pickup_defaults.time_slots, newSlot.trim()],
        },
      }));
      setNewSlot('');
    }
  };

  const removePickupSlot = (idx) => {
    setFormData((prev) => ({
      ...prev,
      pickup_defaults: {
        ...prev.pickup_defaults,
        time_slots: prev.pickup_defaults.time_slots.filter((_, i) => i !== idx),
      },
    }));
  };

  const toggleSection = (section) => {
    setActiveSection(activeSection === section ? null : section);
  };

  if (authLoading || loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }
  if (!store) return null;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(backPath)}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <ArrowLeft className="w-6 h-6 text-gray-600" />
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-800">
              {store.name || store.store_name}
            </h1>
            <p className="text-gray-600">Store profile & settings</p>
          </div>
        </div>
      </div>

      {errors.submit && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-600">
          {errors.submit}
        </div>
      )}

      <div className="space-y-4">
        {/* Contact */}
        <SectionCard
          icon={<Mail className="w-5 h-5" />}
          title="Contact"
          isOpen={activeSection === 'contact'}
          onToggle={() => toggleSection('contact')}
        >
          <div className="grid gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                value={formData.contact.email}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    contact: { ...prev.contact, email: e.target.value },
                  }))
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <input
                type="tel"
                value={formData.contact.phone}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    contact: { ...prev.contact, phone: e.target.value },
                  }))
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>
        </SectionCard>

        {/* Description */}
        <SectionCard
          icon={<FileText className="w-5 h-5" />}
          title="Description"
          isOpen={activeSection === 'description'}
          onToggle={() => toggleSection('description')}
        >
          <textarea
            value={formData.description}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, description: e.target.value }))
            }
            rows={4}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
            placeholder="Describe your store or restaurant..."
          />
        </SectionCard>

        {/* Location */}
        <SectionCard
          icon={<MapPin className="w-5 h-5" />}
          title="Location & Address"
          isOpen={activeSection === 'location'}
          onToggle={() => toggleSection('location')}
        >
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <textarea
                value={formData.address}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, address: e.target.value }))
                }
                rows={2}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={formData.location.coordinates[1]}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      location: {
                        ...prev.location,
                        coordinates: [
                          prev.location.coordinates[0],
                          parseFloat(e.target.value) || 0,
                        ],
                      },
                    }))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={formData.location.coordinates[0]}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      location: {
                        ...prev.location,
                        coordinates: [
                          parseFloat(e.target.value) || 0,
                          prev.location.coordinates[1],
                        ],
                      },
                    }))
                  }
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                />
              </div>
            </div>
          </div>
        </SectionCard>

        {/* Open Hours */}
        <SectionCard
          icon={<Clock className="w-5 h-5" />}
          title="Open Hours"
          isOpen={activeSection === 'open_hours'}
          onToggle={() => toggleSection('open_hours')}
        >
          <div className="space-y-3">
            {DAYS.map((day) => (
              <div key={day} className="flex items-center gap-4">
                <span className="w-24 capitalize text-gray-700">{day}</span>
                <input
                  type="time"
                  value={formData.open_hours[day].open}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      open_hours: {
                        ...prev.open_hours,
                        [day]: { ...prev.open_hours[day], open: e.target.value },
                      },
                    }))
                  }
                  className="px-3 py-2 border border-gray-300 rounded-lg"
                />
                <span className="text-gray-500">to</span>
                <input
                  type="time"
                  value={formData.open_hours[day].close}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      open_hours: {
                        ...prev.open_hours,
                        [day]: { ...prev.open_hours[day], close: e.target.value },
                      },
                    }))
                  }
                  className="px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
            ))}
          </div>
        </SectionCard>

        {/* Pickup Slots */}
        <SectionCard
          icon={<Building2 className="w-5 h-5" />}
          title="Pickup Defaults"
          isOpen={activeSection === 'pickup'}
          onToggle={() => toggleSection('pickup')}
        >
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Pickup Location
              </label>
              <input
                type="text"
                value={formData.pickup_defaults.location}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    pickup_defaults: {
                      ...prev.pickup_defaults,
                      location: e.target.value,
                    },
                  }))
                }
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Time Slots (e.g. 09:00-10:00)
              </label>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={newSlot}
                  onChange={(e) => setNewSlot(e.target.value)}
                  placeholder="09:00-10:00"
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={addPickupSlot}
                  className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {formData.pickup_defaults.time_slots.map((slot, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 px-3 py-1 bg-gray-100 rounded-full text-sm"
                  >
                    {slot}
                    <button
                      type="button"
                      onClick={() => removePickupSlot(idx)}
                      className="text-red-600 hover:text-red-800"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Instructions
              </label>
              <textarea
                value={formData.pickup_defaults.instructions}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    pickup_defaults: {
                      ...prev.pickup_defaults,
                      instructions: e.target.value,
                    },
                  }))
                }
                rows={2}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                placeholder="Pickup instructions for customers"
              />
            </div>
          </div>
        </SectionCard>

        {/* Store Images */}
        <SectionCard
          icon={<ImageIcon className="w-5 h-5" />}
          title="Store Images"
          isOpen={activeSection === 'store_media'}
          onToggle={() => toggleSection('store_media')}
        >
          <div className="space-y-4">
            <div className="flex gap-3">
              <input
                ref={storeMediaInputRef}
                type="file"
                accept="image/*"
                multiple
                className="flex-1 text-sm text-gray-500 file:mr-2 file:py-2 file:px-4 file:rounded file:border-0 file:bg-green-50 file:text-green-700"
              />
              <button
                type="button"
                onClick={handleStoreMediaUpload}
                disabled={storeMediaUploading}
                className="px-5 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition disabled:opacity-50"
              >
                {storeMediaUploading ? 'Uploading...' : 'Upload'}
              </button>
            </div>

            {storeMediaError && (
              <p className="text-sm text-red-600">{storeMediaError}</p>
            )}

            {store.media?.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {store.media.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative group">
                    <img
                      src={url}
                      alt={`Store media ${idx + 1}`}
                      className="w-full h-24 object-cover rounded-lg border border-gray-200"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveStoreMedia(url)}
                      className="absolute top-1 right-1 w-7 h-7 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition text-sm leading-none"
                      title="Remove image"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No store images uploaded yet.</p>
            )}
          </div>
        </SectionCard>

        {/* Documents */}
        <SectionCard
          icon={<FileText className="w-5 h-5" />}
          title="Documents"
          isOpen={activeSection === 'documents'}
          onToggle={() => toggleSection('documents')}
        >
          <div className="space-y-6">
            {/* FSSAI License */}
            <DocumentRow
              label="FSSAI License"
              inputLabel="License Number"
              inputPlaceholder="Enter FSSAI license number"
              doc={getDocByType('fssai_license')}
              onUpload={handleDocUpload}
              docType="fssai_license"
              uploading={docUploading.fssai_license}
              error={docErrors.fssai_license}
              accept="image/*,application/pdf"
            />
            {/* PAN Card */}
            <DocumentRow
              label="PAN Card"
              inputLabel="PAN Number"
              inputPlaceholder="e.g. ABCDЕ1234F"
              doc={getDocByType('pan_card')}
              onUpload={handleDocUpload}
              docType="pan_card"
              uploading={docUploading.pan_card}
              error={docErrors.pan_card}
              accept="image/*,application/pdf"
            />
            {/* Bank Account */}
            <DocumentRow
              label="Bank Account Details"
              inputLabel="Account Details"
              inputPlaceholder="Bank name, account number (last 4 digits), IFSC"
              doc={getDocByType('bank_account')}
              onUpload={handleDocUpload}
              docType="bank_account"
              uploading={docUploading.bank_account}
              error={docErrors.bank_account}
              accept="image/*,application/pdf"
            />
            {/* GST Number */}
            <DocumentRow
              label="GST Number"
              inputLabel="GSTIN"
              inputPlaceholder="e.g. 22AAAAA0000A1Z5"
              doc={getDocByType('gst_number')}
              onUpload={handleDocUpload}
              docType="gst_number"
              uploading={docUploading.gst_number}
              error={docErrors.gst_number}
              accept="image/*,application/pdf"
            />
            {/* Menu and Food Images */}
            <MenuImagesRow
              doc={getDocByType('menu_and_food_images')}
              onUpload={handleMenuImagesUpload}
              onRemove={handleRemoveMenuImage}
              uploading={docUploading.menu_and_food_images}
              error={docErrors.menu_and_food_images}
            />
          </div>
        </SectionCard>
      </div>

      <div className="mt-8 flex justify-end">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Save className="w-5 h-5" />
          )}
          Save Changes
        </button>
      </div>
    </div>
  );
}

function DocumentRow({
  label,
  inputLabel,
  inputPlaceholder,
  doc,
  onUpload,
  docType,
  uploading,
  error,
  accept,
}) {
  const [inputValue, setInputValue] = useState(doc?.input_value || '');
  const fileRef = useRef(null);

  useEffect(() => {
    setInputValue(doc?.input_value || '');
  }, [doc?.input_value]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      return;
    }
    onUpload(docType, file, inputValue);
    fileRef.current.value = '';
  };

  const link = doc?.link || doc?.url;
  return (
    <div className="p-4 border border-gray-200 rounded-lg">
      <h4 className="font-semibold text-gray-800 mb-3">{label}</h4>
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <label className="block text-sm text-gray-600 mb-1">{inputLabel}</label>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={inputPlaceholder}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">Document (image or PDF)</label>
          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept={accept}
              className="flex-1 text-sm text-gray-500 file:mr-2 file:py-2 file:px-4 file:rounded file:border-0 file:bg-green-50 file:text-green-700"
            />
            <button
              type="submit"
              disabled={uploading}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm"
            >
              {uploading ? 'Uploading...' : 'Upload'}
            </button>
          </form>
        </div>
      </div>
      {link && (
        <div className="mt-2 flex items-center gap-2">
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-green-600 hover:underline text-sm"
          >
            View document
          </a>
          {inputValue && (
            <span className="text-gray-500 text-sm">• {inputValue}</span>
          )}
        </div>
      )}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}

function MenuImagesRow({ doc, onUpload, onRemove, uploading, error }) {
  const fileRef = useRef(null);
  const links = doc?.links || [];

  const handleSubmit = (e) => {
    e.preventDefault();
    const files = fileRef.current?.files;
    if (!files?.length) return;
    onUpload(Array.from(files));
    fileRef.current.value = '';
  };

  return (
    <div className="p-4 border border-gray-200 rounded-lg">
      <h4 className="font-semibold text-gray-800 mb-3">Menu and Food Images</h4>
      <p className="text-sm text-gray-500 mb-3">Upload multiple images of your menu and food items.</p>
      <form onSubmit={handleSubmit} className="mb-4">
        <div className="flex gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="flex-1 text-sm text-gray-500 file:mr-2 file:py-2 file:px-4 file:rounded file:border-0 file:bg-green-50 file:text-green-700"
          />
          <button
            type="submit"
            disabled={uploading}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm"
          >
            {uploading ? 'Uploading...' : 'Add Images'}
          </button>
        </div>
      </form>
      {links.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {links.map((link, idx) => (
            <div key={idx} className="relative group">
              <a href={link} target="_blank" rel="noopener noreferrer" className="block">
                <img
                  src={link}
                  alt={`Menu ${idx + 1}`}
                  className="w-full h-24 object-cover rounded-lg border border-gray-200"
                />
              </a>
              <button
                type="button"
                onClick={() => onRemove(link)}
                className="absolute top-1 right-1 w-6 h-6 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition text-sm leading-none"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}

function SectionCard({ icon, title, isOpen, onToggle, children }) {
  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition text-left"
      >
        <div className="flex items-center gap-3 text-green-600">{icon}</div>
        <span className="flex-1 font-semibold text-gray-800">{title}</span>
        <span className="text-2xl text-gray-400">{isOpen ? '−' : '+'}</span>
      </button>
      {isOpen && <div className="px-4 pb-4 pt-0 border-t border-gray-100">{children}</div>}
    </div>
  );
}
