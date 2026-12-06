import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { BlurFade } from '@/components/motion/BlurFade';
import { ClinicalSelect } from '@/components/motion/ClinicalSelect';
import { DirectionAwareTabs } from '@/components/motion/DirectionAwareTabs';
import { SpotlightDoctorCard } from '@/components/motion/SpotlightDoctorCard';
import { Skeleton } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Input } from '@/components/ui/Input';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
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

type VisitMode = '' | 'IN_CLINIC' | 'ONLINE';

export function DoctorsDirectoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') ?? '';
  const speciality = searchParams.get('speciality') ?? '';
  const mode = (searchParams.get('mode') ?? '') as VisitMode;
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
  const hasFilters = Boolean(q || speciality || mode || maxFee);

  return (
    <div className="bg-[#FFFFFF]">
      {/* Full-bleed Filter Header Band */}
      <section className="bg-[#FFFFFF] border-b border-[rgba(11,31,68,0.08)]">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8 pt-10 pb-9">
          <BlurFade inView={false}>
            <h1 className="detent-display text-[36px] sm:text-[48px] text-[#0B1F44]">
              Find a specialist.{' '}
              <span className="text-[#737C8C]">Compare real schedules.</span>
            </h1>
          </BlurFade>

          <search className="relative z-20 mt-8 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-5 relative">
                <Icon
                  name="ph:magnifying-glass"
                  size={16}
                  className="text-[#737C8C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                />
                <Input
                  type="search"
                  value={q}
                  onChange={(e) => updateParam('q', e.target.value)}
                  placeholder="Search by doctor name, specialty, or city"
                  className="pl-10 clinical-caret"
                />
              </div>

              <div className="md:col-span-3 flex items-center">
                <DirectionAwareTabs
                  value={mode}
                  onChange={(val) => updateParam('mode', val)}
                  layoutId="directory-visit-mode"
                  size="sm"
                  className="w-full grid grid-cols-3"
                  items={[
                    { value: '', label: 'All' },
                    { value: 'IN_CLINIC', label: 'In-clinic' },
                    { value: 'ONLINE', label: 'Video' },
                  ]}
                />
              </div>

              <div className="md:col-span-2">
                <ClinicalSelect
                  ariaLabel="Maximum consultation fee"
                  value={maxFee}
                  onChange={(val) => updateParam('maxFee', val)}
                  options={[
                    { value: '', label: 'Any fee' },
                    { value: '75', label: 'Up to $75' },
                    { value: '100', label: 'Up to $100' },
                    { value: '125', label: 'Up to $125' },
                    { value: '150', label: 'Up to $150' },
                  ]}
                />
              </div>

              <div className="md:col-span-2">
                <ClinicalSelect
                  ariaLabel="Sort physicians"
                  value={sort}
                  onChange={(val) => updateParam('sort', val)}
                  options={[
                    { value: 'rating', label: 'Highest rated' },
                    { value: 'fee_asc', label: 'Fee: low to high' },
                    { value: 'fee_desc', label: 'Fee: high to low' },
                    { value: 'experience', label: 'Most experienced' },
                  ]}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => updateParam('speciality', '')}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors cursor-pointer border',
                  !speciality
                    ? 'bg-[#0B1F44] text-white border-[#0B1F44]'
                    : 'bg-[#F7F8FA] text-[#526071] border-transparent hover:bg-[#EEF2F7] hover:text-[#0B1F44]',
                )}
              >
                All specialties
              </button>
              {SPECIALITIES.map((spec) => {
                const active = speciality === spec;
                return (
                  <button
                    key={spec}
                    type="button"
                    onClick={() => updateParam('speciality', active ? '' : spec)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors cursor-pointer border',
                      active
                        ? 'bg-[#0B1F44] text-white border-[#0B1F44]'
                        : 'bg-[#F7F8FA] text-[#526071] border-transparent hover:bg-[#EEF2F7] hover:text-[#0B1F44]',
                    )}
                  >
                    {spec}
                  </button>
                );
              })}

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="ml-auto text-[13px] font-medium text-[#2563EB] hover:underline cursor-pointer"
                >
                  Clear filters
                </button>
              )}
            </div>
          </search>
        </div>
      </section>

      {/* Full-bleed Results Band */}
      <section className="bg-[#F7F8FA] min-h-[50vh] py-10 sm:py-12">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-8">
          <div className="flex items-center justify-between mb-6 text-[14px] text-[#737C8C]">
            <span className="tabular-nums font-medium text-[#0B1F44]">
              {total} {total === 1 ? 'specialist' : 'specialists'} available
            </span>
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="bg-[#FFFFFF] rounded-[18px] p-4 space-y-3 border border-[rgba(11,31,68,0.08)]">
                  <Skeleton className="w-full aspect-[4/5]" />
                  <Skeleton className="w-2/3 h-5" />
                  <Skeleton className="w-1/2 h-4" />
                </div>
              ))}
            </div>
          ) : isError ? (
            <div className="bg-[#FFFFFF] rounded-[18px] border border-[rgba(11,31,68,0.08)] p-12 text-center">
              <Icon name="ph:warning-circle" size={24} className="text-[#B91C1C] mx-auto mb-3" />
              <p className="text-[17px] font-semibold text-[#0B1F44]">
                Unable to load specialists right now
              </p>
              <p className="text-[14px] text-[#526071] mt-1">
                Please check your connection and try again.
              </p>
              <Button variant="secondary" className="mt-5 rounded-full" onClick={() => void refetch()}>
                Try again
              </Button>
            </div>
          ) : doctors.length === 0 ? (
            <div className="bg-[#FFFFFF] rounded-[18px] border border-[rgba(11,31,68,0.08)] p-12 text-center">
              <Icon name="ph:magnifying-glass" size={24} className="text-[#737C8C] mx-auto mb-3" />
              <p className="text-[17px] font-semibold text-[#0B1F44]">No matching specialists</p>
              <p className="text-[14px] text-[#526071] mt-1">
                Try adjusting your search or clearing one of the active filters.
              </p>
              <Button variant="secondary" className="mt-5 rounded-full" onClick={clearFilters}>
                Reset all filters
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {doctors.map((doc) => (
                <SpotlightDoctorCard key={doc._id} doctor={doc} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                className="rounded-full"
                disabled={page <= 1}
                onClick={() => updateParam('page', String(page - 1))}
              >
                Previous
              </Button>
              <span className="text-[13.5px] font-medium text-[#526071] px-2 tabular-nums">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                className="rounded-full"
                disabled={page >= totalPages}
                onClick={() => updateParam('page', String(page + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
