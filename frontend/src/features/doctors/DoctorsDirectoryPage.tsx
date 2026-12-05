import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Card, Skeleton } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { ImagePlaceholder } from '@/components/ui/ImagePlaceholder';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import type { Doctor } from '@/types/api';

const SPECIALITIES = [
  'General Medicine',
  'Cardiology',
  'Dermatology',
  'Pediatrics',
  'Neurology',
  'Orthopedics',
  'Gynecology',
  'Gastroenterology',
];

export function DoctorsDirectoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') ?? '';
  const speciality = searchParams.get('speciality') ?? '';
  const mode = searchParams.get('mode') ?? '';
  const maxFee = searchParams.get('maxFee') ?? '';
  const sort = searchParams.get('sort') ?? 'rating';
  const page = Number(searchParams.get('page') ?? '1');

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const clearFilters = () => setSearchParams({});

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['doctors', { q, speciality, mode, maxFee, sort, page }],
    retry: 0,
    queryFn: async () => {
      const res = await api.get('/doctors', {
        params: {
          q: q || undefined,
          speciality: speciality || undefined,
          mode: mode || undefined,
          maxFee: maxFee || undefined,
          sort,
          page,
          limit: 12,
        },
      });
      return res.data.data as {
        items: Doctor[];
        pagination: { page: number; limit: number; total: number; pages: number };
      };
    },
  });

  const doctors = data?.items ?? [];
  const total = data?.pagination.total ?? 0;
  const totalPages = data?.pagination.pages ?? 1;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-[32px] font-medium text-[#0F172A] tracking-[-0.02em]">
          Find a physician
        </h1>
        <p className="text-[15px] text-[#475569] mt-1">
          Filter specialists by department, visit mode, consultation fee, and patient ratings.
        </p>
      </div>

      {/* Semantic <search> landmark with URL-synced filters */}
      <search className="mb-6">
        <Card className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 relative">
              <Icon
                name="ph:magnifying-glass"
                size={16}
                className="text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <Input
                type="search"
                value={q}
                onChange={(e) => updateParam('q', e.target.value)}
                placeholder="Search by doctor name, speciality, or city"
                className="pl-9"
              />
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Visit mode"
                value={mode}
                onChange={(e) => updateParam('mode', e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] bg-[#FFFFFF] border border-[rgba(15,23,42,0.16)] text-[14px] text-[#0F172A]"
              >
                <option value="">All visit modes</option>
                <option value="IN_CLINIC">In-clinic</option>
                <option value="ONLINE">Online</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Maximum consultation fee"
                value={maxFee}
                onChange={(e) => updateParam('maxFee', e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] bg-[#FFFFFF] border border-[rgba(15,23,42,0.16)] text-[14px] text-[#0F172A]"
              >
                <option value="">Any fee</option>
                <option value="75">Up to $75</option>
                <option value="100">Up to $100</option>
                <option value="125">Up to $125</option>
                <option value="150">Up to $150</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Sort physicians"
                value={sort}
                onChange={(e) => updateParam('sort', e.target.value)}
                className="w-full h-10 px-3 rounded-[8px] bg-[#FFFFFF] border border-[rgba(15,23,42,0.16)] text-[14px] text-[#0F172A]"
              >
                <option value="rating">Sort: Highest rated</option>
                <option value="fee_asc">Sort: Fee low to high</option>
                <option value="fee_desc">Sort: Fee high to low</option>
                <option value="experience">Sort: Most experience</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-[rgba(15,23,42,0.08)]">
            <button
              type="button"
              onClick={() => updateParam('speciality', '')}
              className={cn(
                'px-3 py-1 rounded-[8px] text-[13px] transition-colors cursor-pointer border',
                !speciality
                  ? 'bg-[#102A5C] text-white border-[#102A5C]'
                  : 'bg-[#FFFFFF] text-[#475569] border-[rgba(15,23,42,0.12)] hover:bg-[#ECEFF4]',
              )}
            >
              All specialities
            </button>
            {SPECIALITIES.map((spec) => {
              const active = speciality === spec;
              return (
                <button
                  key={spec}
                  type="button"
                  onClick={() => updateParam('speciality', active ? '' : spec)}
                  className={cn(
                    'px-3 py-1 rounded-[8px] text-[13px] transition-colors cursor-pointer border',
                    active
                      ? 'bg-[#102A5C] text-white border-[#102A5C]'
                      : 'bg-[#FFFFFF] text-[#475569] border-[rgba(15,23,42,0.12)] hover:bg-[#ECEFF4]',
                  )}
                >
                  {spec}
                </button>
              );
            })}

            {(q || speciality || mode || maxFee) && (
              <button
                type="button"
                onClick={clearFilters}
                className="ml-auto text-[12px] text-[#102A5C] hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>
        </Card>
      </search>

      <div className="flex items-center justify-between mb-4 text-[13px] text-[#64748B]">
        <span className="font-mono tabular-nums">
          {total} {total === 1 ? 'physician' : 'physicians'} found
        </span>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="p-4 space-y-3">
              <Skeleton className="w-full h-52" />
              <Skeleton className="w-2/3 h-5" />
              <Skeleton className="w-1/2 h-4" />
            </Card>
          ))}
        </div>
      ) : isError ? (
        <Card className="p-12 text-center">
          <Icon name="ph:warning-circle" size={24} className="text-[#B91C1C] mx-auto mb-3" />
          <p className="text-[16px] font-medium text-[#0F172A]">Unable to load physician directory</p>
          <p className="text-[14px] text-[#475569] mt-1">
            Ensure the backend API and MongoDB database are running, then try again.
          </p>
          <Button variant="secondary" className="mt-4" onClick={() => void refetch()}>
            Retry
          </Button>
        </Card>
      ) : doctors.length === 0 ? (
        <Card className="p-12 text-center">
          <Icon name="ph:magnifying-glass" size={24} className="text-[#64748B] mx-auto mb-3" />
          <p className="text-[16px] font-medium text-[#0F172A]">No matching physicians</p>
          <p className="text-[14px] text-[#475569] mt-1">
            Try clearing a filter or broadening your fee range.
          </p>
          <Button variant="secondary" className="mt-4" onClick={clearFilters}>
            Clear all filters
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {doctors.map((doc) => (
            <Card
              key={doc._id}
              className="overflow-hidden flex flex-col hover:border-[#102A5C] transition-colors"
            >
              <div className="p-4 flex items-start gap-4">
                <ImagePlaceholder
                  slotId={doc.imageSlotId}
                  src={doc.avatarUrl}
                  alt={doc.name}
                  compact
                  className="w-20 h-24 rounded-[8px] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <Badge tone={doc.acceptingBookings ? 'open' : 'neutral'} dot>
                      {doc.acceptingBookings ? 'Accepting' : 'Paused'}
                    </Badge>
                    {doc.ratingCount > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono text-[12px] text-[#475569] tabular-nums">
                        <Icon name="ph:star-fill" size={14} className="text-[#102A5C]" />
                        {doc.ratingAvg.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <h2 className="text-[16px] font-medium text-[#0F172A] truncate">{doc.name}</h2>
                  <p className="text-[13px] text-[#102A5C] font-medium">{doc.speciality}</p>
                  <p className="text-[12px] text-[#64748B] mt-0.5 truncate">{doc.degree}</p>
                </div>
              </div>

              <div className="px-4 pb-4 flex-1 flex flex-col justify-between gap-4">
                <p className="text-[13px] text-[#475569] line-clamp-2 leading-5">{doc.about}</p>

                <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#475569]">
                  <span className="inline-flex items-center gap-1 bg-[#F5F7FA] px-2 py-1 rounded-[6px]">
                    <Icon name="ph:map-pin" size={14} className="text-[#64748B]" />
                    {doc.clinicAddress.city}
                  </span>
                  <span className="inline-flex items-center gap-1 bg-[#F5F7FA] px-2 py-1 rounded-[6px] font-mono tabular-nums">
                    <Icon name="ph:briefcase" size={14} className="text-[#64748B]" />
                    {doc.experienceYears} yrs
                  </span>
                  {(doc.modes ?? []).map((m) => (
                    <span
                      key={m}
                      className="bg-[#EBF1FA] text-[#102A5C] px-2 py-1 rounded-[6px] font-medium"
                    >
                      {m === 'ONLINE' ? 'Online' : 'In-clinic'}
                    </span>
                  ))}
                </div>

                <div className="pt-3 border-t border-[rgba(15,23,42,0.08)] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] text-[#64748B]">Consultations from</p>
                    <p className="font-mono text-[15px] font-medium text-[#0F172A] tabular-nums">
                      {formatCurrency(doc.minFee ?? 0)}
                    </p>
                  </div>
                  <Link
                    to={`/doctors/${doc.slug}`}
                    className="h-9 px-4 rounded-[8px] bg-[#102A5C] hover:bg-[#0B1F44] text-white text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    View schedule
                    <Icon name="ph:arrow-right" size={14} />
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => updateParam('page', String(page - 1))}
          >
            Previous
          </Button>
          <span className="font-mono text-[13px] text-[#475569] px-3 tabular-nums">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => updateParam('page', String(page + 1))}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
