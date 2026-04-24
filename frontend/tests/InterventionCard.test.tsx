import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import InterventionCard from '@/components/InterventionCard';
import type { Intervention } from '@/lib/types';

const iv: Intervention = {
  id: 'iv-1',
  runId: 'run-1',
  action: 'send-introduction-message',
  proposal: { to: 'alex@berkeley', message: 'hi' },
  status: 'pending',
  createdAt: 0,
};

describe('InterventionCard', () => {
  it('renders proposal text and fires approve/reject callbacks', () => {
    const onApprove = vi.fn();
    const onReject = vi.fn();
    render(<InterventionCard intervention={iv} onApprove={onApprove} onReject={onReject} />);
    const proposal = screen.getByTestId('intervention-proposal');
    expect(proposal.textContent).toContain('alex@berkeley');
    expect(screen.getByTestId('approve-btn')).toBeInTheDocument();
    expect(screen.getByTestId('reject-btn')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('approve-btn'));
    expect(onApprove).toHaveBeenCalledWith('iv-1');
    fireEvent.click(screen.getByTestId('reject-btn'));
    expect(onReject).toHaveBeenCalledWith('iv-1');
  });
});
