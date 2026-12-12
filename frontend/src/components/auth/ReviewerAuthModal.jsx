import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import Button from '../common/Button';
import { FormField, SelectInput, TextInput } from '../common/FormControls';
import Modal from '../common/Modal';
import { useAuth } from '../../context/AuthContext';

export default function ReviewerAuthModal() {
  const { authModalOpen, closeAuthModal, signIn, register, setupStatus, reviewer } = useAuth();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('procurement_reviewer');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authModalOpen) return;
    setError('');
    setPassword('');
    if (!setupStatus.has_reviewers) {
      setMode('register');
    }
  }, [authModalOpen, setupStatus.has_reviewers]);

  const canRegister =
    !setupStatus.has_reviewers ||
    setupStatus.self_signup_enabled ||
    reviewer?.role === 'procurement_admin';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signIn({ email, password });
      } else {
        await register({ email, full_name: fullName, password, role });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={authModalOpen}
      onClose={closeAuthModal}
      title={mode === 'login' ? 'Reviewer Sign In' : 'Create Reviewer Account'}
      subtitle="Verify your identity to approve recommendations and issue mock purchase orders."
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-[#CEE2D8] bg-[#EAF3EF] p-3 text-xs text-[#16231E]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#175240]" aria-hidden="true" />
          <p className="leading-relaxed">
            {!setupStatus.has_reviewers
              ? 'No reviewer accounts exist yet. Create the first account to bootstrap this workspace as Procurement Admin.'
              : 'All approval and rejection decisions are cryptographically bound to your verified session and recorded in the audit ledger.'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#DCE3DF] bg-[#F7FAF8] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
              mode === 'login' ? 'bg-white text-[#175240] shadow-xs' : 'text-[#5E6D67] hover:text-[#16231E]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            disabled={!canRegister}
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-lg py-1.5 text-xs font-semibold transition-colors disabled:opacity-45 ${
              mode === 'register' ? 'bg-white text-[#175240] shadow-xs' : 'text-[#5E6D67] hover:text-[#16231E]'
            }`}
          >
            {!setupStatus.has_reviewers ? 'Initial Admin Setup' : 'Create Account'}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <FormField label="Full Name" required>
              <TextInput
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Priya Sharma"
                required
                minLength={2}
              />
            </FormField>
          )}

          <FormField label="Work Email" required>
            <TextInput
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="reviewer@company.com"
              required
              autoComplete="email"
            />
          </FormField>

          <FormField
            label="Password"
            required
            hint={mode === 'register' ? 'Minimum 8 characters; stored using salted scrypt.' : undefined}
          >
            <TextInput
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              minLength={mode === 'register' ? 8 : 1}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </FormField>

          {mode === 'register' && reviewer?.role === 'procurement_admin' && setupStatus.has_reviewers && (
            <FormField label="Reviewer Role">
              <SelectInput value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="procurement_reviewer">Procurement Reviewer</option>
                <option value="finance_approver">Finance Approver</option>
                <option value="procurement_admin">Procurement Admin</option>
              </SelectInput>
            </FormField>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={closeAuthModal} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {mode === 'login'
                ? 'Sign In'
                : !setupStatus.has_reviewers
                  ? 'Create Admin & Sign In'
                  : 'Register & Sign In'}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
