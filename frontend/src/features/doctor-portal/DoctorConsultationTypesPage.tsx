import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { Badge, Card } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ModalDialog } from '@/components/ui/Dialog';
import { Icon } from '@/components/ui/Icon';
import { FieldLabel, Input, Textarea } from '@/components/ui/Input';
import { Switch } from '@/components/ui/Switch';
import { api, getApiErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { ConsultationType, VisitMode } from '@/types/api';

export function DoctorConsultationTypesPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [price, setPrice] = useState(95);
  const [visitMode, setVisitMode] = useState<VisitMode>('IN_CLINIC');
  const [afterBufferMinutes, setAfterBufferMinutes] = useState(10);
  const [minimumBookingNoticeMinutes, setMinimumBookingNoticeMinutes] = useState(120);
  const [requiresConfirmation, setRequiresConfirmation] = useState(false);

  const { data: items } = useQuery({
    queryKey: ['doctor-consultation-types'],
    queryFn: async () => {
      const res = await api.get('/doctor/consultation-types');
      return res.data.data as ConsultationType[];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      await api.post('/doctor/consultation-types', {
        title,
        slug:
          slug ||
          title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, ''),
        description,
        durationMinutes,
        price,
        visitMode,
        afterBufferMinutes,
        minimumBookingNoticeMinutes,
        requiresConfirmation,
      });
    },
    onSuccess: () => {
      toast.success('Consultation type created');
      setModalOpen(false);
      setTitle('');
      setSlug('');
      setDescription('');
      void queryClient.invalidateQueries({ queryKey: ['doctor-consultation-types'] });
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to create consultation type')),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      await api.patch(`/doctor/consultation-types/${id}`, { isActive });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['doctor-consultation-types'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/doctor/consultation-types/${id}`);
    },
    onSuccess: () => {
      toast.success('Consultation type removed');
      void queryClient.invalidateQueries({ queryKey: ['doctor-consultation-types'] });
    },
  });

  return (
    <div className="space-y-6 max-w-[960px]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-medium text-[#0F172A] tracking-[-0.02em]">
            Consultation types
          </h1>
          <p className="text-[14px] text-[#475569] mt-1">
            Configure durations, fees, charting buffers, and booking notice rules per service.
          </p>
        </div>
        <Button onClick={() => setModalOpen(true)}>
          <Icon name="ph:plus" size={16} />
          New consultation type
        </Button>
      </div>

      <div className="space-y-3">
        {(items ?? []).map((ct) => (
          <Card key={ct._id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[16px] font-medium text-[#0F172A]">{ct.title}</h2>
                <Badge tone="navy">{ct.visitMode === 'ONLINE' ? 'Online' : 'In-clinic'}</Badge>
                {ct.requiresConfirmation && <Badge tone="pending">Manual approval</Badge>}
              </div>
              {ct.description && <p className="text-[13px] text-[#475569]">{ct.description}</p>}
              <div className="flex flex-wrap items-center gap-3 text-[12px] font-mono text-[#64748B] tabular-nums pt-1">
                <span>{ct.durationMinutes} min</span>
                <span>·</span>
                <span className="text-[#0F172A] font-medium">{formatCurrency(ct.price, ct.currency)}</span>
                <span>·</span>
                <span>{ct.afterBufferMinutes}m buffer</span>
                <span>·</span>
                <span>{ct.minimumBookingNoticeMinutes}m min notice</span>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <Switch
                checked={ct.isActive}
                aria-label={`Toggle ${ct.title}`}
                onCheckedChange={(checked) => toggleMutation.mutate({ id: ct._id, isActive: checked })}
              />
              <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(ct._id)}>
                <Icon name="ph:trash" size={16} />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <ModalDialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title="Create consultation type"
        description="Define a bookable clinical service with its own duration, fee, and buffer rules."
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="ct-title" required>
                Title
              </FieldLabel>
              <Input
                id="ct-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Lab Results Follow-up"
              />
            </div>
            <div>
              <FieldLabel htmlFor="ct-mode">Visit mode</FieldLabel>
              <select
                id="ct-mode"
                value={visitMode}
                onChange={(e) => setVisitMode(e.target.value as VisitMode)}
                className="w-full h-10 px-3 rounded-[8px] border border-[rgba(15,23,42,0.16)] bg-[#FFFFFF] text-[14px]"
              >
                <option value="IN_CLINIC">In-clinic</option>
                <option value="ONLINE">Online</option>
              </select>
            </div>
            <div>
              <FieldLabel htmlFor="ct-dur">Duration (min)</FieldLabel>
              <Input
                id="ct-dur"
                type="number"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ct-price">Fee (USD)</FieldLabel>
              <Input
                id="ct-price"
                type="number"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ct-buf">Post-visit buffer (min)</FieldLabel>
              <Input
                id="ct-buf"
                type="number"
                value={afterBufferMinutes}
                onChange={(e) => setAfterBufferMinutes(Number(e.target.value))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ct-notice">Min notice (min)</FieldLabel>
              <Input
                id="ct-notice"
                type="number"
                value={minimumBookingNoticeMinutes}
                onChange={(e) => setMinimumBookingNoticeMinutes(Number(e.target.value))}
              />
            </div>
          </div>

          <div>
            <FieldLabel htmlFor="ct-desc">Description</FieldLabel>
            <Textarea
              id="ct-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain what this visit covers"
            />
          </div>

          <div className="flex items-center justify-between py-2">
            <div>
              <p className="text-[13px] font-medium text-[#0F172A]">Require manual confirmation</p>
              <p className="text-[12px] text-[#64748B]">
                New bookings stay Pending until you accept them
              </p>
            </div>
            <Switch checked={requiresConfirmation} onCheckedChange={setRequiresConfirmation} />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={title.trim().length < 2 || createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              {createMutation.isPending ? 'Creating...' : 'Create service'}
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
