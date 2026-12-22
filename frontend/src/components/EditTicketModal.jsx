
import { useState } from "react";
import { X, Save } from "lucide-react";

import "./EditTicketModal.css";

const EditTicketModal = ({
  ticket,
  isLockOwned,
  onSave,
  onClose,
}) => {
  const [formData, setFormData] = useState(() => ({
    subject: ticket?.subject || "",
    description: ticket?.description || "",
    priority: ticket?.priority || "MEDIUM",
    status: ticket?.status || "OPEN",
    assignedTo: ticket?.assignedTo || "",
  }));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isFormDisabled = saving || !isLockOwned;

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!isLockOwned || saving) {
      return;
    }

    setError("");
    setSaving(true);

    try {
      await onSave({
        subject: formData.subject.trim(),
        description: formData.description.trim(),
        priority: formData.priority,
        status: formData.status,
        assignedTo: formData.assignedTo.trim() || null,
      });
    } catch (err) {
      setError(err.message || "Unable to update ticket.");
    } finally {
      setSaving(false);
    }
  };

  if (!ticket) return null;

  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <section
        className="edit-ticket-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-ticket-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">
              TICKET #{ticket.ticketNumber}
            </span>
            <h2 id="edit-ticket-title">Edit ticket</h2>
          </div>

          <button
            type="button"
            className="modal-close-button"
            onClick={onClose}
            aria-label="Close modal"
            disabled={saving}
          >
            <X size={19} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {!isLockOwned && (
            <p className="modal-lock-warning" role="alert">
              Your editing lock has been lost. This ticket is now
              read-only. Close this window and acquire the lock again
              before making changes.
            </p>
          )}

          <div className="modal-form-group">
            <label htmlFor="edit-subject">Subject</label>
            <input
              id="edit-subject"
              name="subject"
              value={formData.subject}
              onChange={handleChange}
              maxLength={200}
              required
              disabled={isFormDisabled}
            />
          </div>

          <div className="modal-form-group">
            <label htmlFor="edit-description">Description</label>
            <textarea
              id="edit-description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              maxLength={2000}
              rows={4}
              required
              disabled={isFormDisabled}
            />
          </div>

          <div className="modal-form-row">
            <div className="modal-form-group">
              <label htmlFor="edit-priority">Priority</label>
              <select
                id="edit-priority"
                name="priority"
                value={formData.priority}
                onChange={handleChange}
                disabled={isFormDisabled}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div className="modal-form-group">
              <label htmlFor="edit-status">Status</label>
              <select
                id="edit-status"
                name="status"
                value={formData.status}
                onChange={handleChange}
                disabled={isFormDisabled}
              >
                <option value="OPEN">Open</option>
                <option value="IN_PROGRESS">In progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>
          </div>

          <div className="modal-form-group">
            <label htmlFor="edit-assignedTo">Assigned to</label>
            <input
              id="edit-assignedTo"
              name="assignedTo"
              value={formData.assignedTo}
              onChange={handleChange}
              placeholder="Enter staff name or leave blank"
              disabled={isFormDisabled}
            />
          </div>

          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}

          <div className="modal-footer">
            <button
              type="button"
              className="modal-cancel-button"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="modal-save-button"
              disabled={isFormDisabled}
            >
              <Save size={16} />
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};

export default EditTicketModal;
