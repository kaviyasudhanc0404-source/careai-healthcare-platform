import React, { useState } from 'react';
import { format } from 'date-fns';
import { useSeen } from '@/hooks/useAdminPage';
import { useLoad } from '@/hooks/useLoad';
import { send } from '@/lib/send';
import { BRAND, BrandLoader } from '@/components/brand/Logo';
import { doctorName } from '@/components/doctors/doctor';
import { ChevronLeft, ChevronRight, Eye, EyeOff, Star, Trash2 } from '@/components/icons';
import { EmptyState, Facts, PageHeader, Panel, SearchField, Segmented, StatusPill } from '@/components/kit';
import { BarList } from '@/components/kit/charts';
import { confirmAction } from '@/components/kit/confirm';
import { Choice, Stars } from '@/components/kit/form';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';

type Kind = 'doctors' | 'platform';
interface Person { name: string; email?: string }
interface Rating {
  _id: string; rating: number; review?: string; createdAt: string;
  /** Doctor ratings (people may have left since) */
  patient?: Person | null; doctor?: { specialization?: string; user?: Person | null } | null;
  /** Reviews of the platform */
  name?: string; role?: string; isPublished?: boolean;
}

/** Where each kind of review comes from and goes to */
const SOURCE: Record<Kind, { list: string; item: string }> = {
  doctors: { list: '/api/ratings/admin/all', item: '/api/ratings' },
  platform: { list: '/api/platform-reviews/admin/all', item: '/api/platform-reviews' },
};
const PAGE_SIZE = 100;
const STAR_FILTER = [{ value: '0', label: 'Any rating' }, ...[5, 4, 3, 2, 1].map((star) => ({ value: String(star), label: `${star} star${star > 1 ? 's' : ''}` }))];

const AdminRatings: React.FC = () => {
  useSeen('ratings');
  const [kind, setKind] = useState<Kind>('doctors');
  return (
    <>
      <PageHeader title="Ratings and reviews" actions={<Segmented<Kind> label="Reviews of" value={kind} onChange={setKind} options={[{ value: 'doctors', label: 'Doctors' }, { value: 'platform', label: BRAND }]} />} />
      <ReviewList key={kind} kind={kind} />
    </>
  );
};

const ReviewList: React.FC<{ kind: Kind }> = ({ kind }) => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [star, setStar] = useState('0');
  const [open, setOpen] = useState<Rating | null>(null);
  const { data, reload, failed } = useLoad<{ ratings?: Rating[]; reviews?: Rating[]; total: number; pages: number }>(`${SOURCE[kind].list}?page=${page}&limit=${PAGE_SIZE}`);
  if (!data) return failed ? <EmptyState icon={Star} title="Reviews did not load" action={<Button onClick={reload}>Try again</Button>} /> : <BrandLoader label="Loading reviews" />;

  const all = data.ratings ?? data.reviews ?? [];
  const average = all.length ? all.reduce((sum, { rating }) => sum + rating, 0) / all.length : 0;
  const shown = all.filter((item) =>
    (star === '0' || item.rating === Number(star)) &&
    [item.patient?.name, item.doctor?.user?.name, item.doctor?.specialization, item.name, item.role, item.review].join(' ').toLowerCase().includes(search.trim().toLowerCase()));

  const done = () => {
    setOpen(null);
    reload();
  };
  const publish = async (item: Rating) => {
    if (await send('PUT', `${SOURCE[kind].item}/${item._id}/publish`, item.isPublished ? 'Hidden from the home page' : 'Shown on the home page')) done();
  };
  const remove = async (item: Rating) => {
    if ((await confirmAction({ title: 'Delete this review?', action: 'Delete review' })) && (await send('DELETE', `${SOURCE[kind].item}/${item._id}`, 'Review deleted'))) done();
  };

  const writer = (item: Rating) => item.patient?.name ?? item.name ?? 'Someone who has left';
  const subject = (item: Rating) => (item.doctor?.user ? doctorName(item.doctor.user.name) : 'a doctor who has left');
  const day = (item: Rating) => format(new Date(item.createdAt), 'd MMM yyyy');
  const head = (item: Rating) => (
    <div className="flex h-7 items-center justify-between gap-2"><Stars value={item.rating} />{kind === 'platform' && <StatusPill status={item.isPublished ? 'published' : 'hidden'} />}</div>
  );
  const actions = (item: Rating) => (
    <>
      {kind === 'platform' && <Button size="sm" variant="outline" onClick={() => publish(item)}>{item.isPublished ? <EyeOff /> : <Eye />}{item.isPublished ? 'Hide' : 'Publish'}</Button>}
      <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(item)}><Trash2 />Delete</Button>
    </>
  );

  if (!all.length) return <EmptyState icon={Star} title="No reviews yet" />;
  return (
    <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[20rem_1fr]">
      <Panel className="lg:sticky lg:top-24">
        <p className="font-display text-6xl font-bold tabular-nums tracking-tight">{average.toFixed(1)}</p>
        <Stars value={average} className="mt-1" />
        <p className="mb-6 mt-2 text-sm text-muted-foreground">{data.pages > 1 ? `Average of ${all.length} on this page, ${data.total} in all` : `Average of ${data.total} review${data.total > 1 ? 's' : ''}`}</p>
        <BarList items={[5, 4, 3, 2, 1].map((value) => ({ label: `${value} star${value > 1 ? 's' : ''}`, value: all.filter(({ rating }) => rating === value).length }))} />
      </Panel>
      <div>
        <div className="mb-4 flex gap-3">
          <SearchField value={search} onChange={setSearch} placeholder="Search names and reviews" className="flex-1" />
          <Choice value={star} onChange={setStar} options={STAR_FILTER} aria-label="Filter by rating" className="w-36 shrink-0" />
        </div>
        {!shown.length && <EmptyState icon={Star} title="Nothing matches" />}
        <ul className="space-y-3">
          {shown.map((item) => (
            <li key={item._id} className="relative rounded-panel border bg-card p-5 transition-colors hover:border-cobalt-300">
              {head(item)}
              <button type="button" onClick={() => setOpen(item)} className="card-opener mt-2 block w-full truncate text-left text-lg">{item.review || <span className="text-muted-foreground">Stars only, no words</span>}</button>
              <div className="mt-2 flex justify-between gap-2 max-sm:flex-col sm:items-center">
                <p className="min-w-0 truncate text-sm text-muted-foreground"><b className="font-semibold text-foreground">{writer(item)}</b>{kind === 'doctors' ? ` about ${subject(item)}` : `, ${item.role?.toLowerCase()}`}, {day(item)}</p>
                <div className="flex shrink-0 gap-1 [&>button]:relative">{actions(item)}</div>
              </div>
            </li>
          ))}
        </ul>
        {open && (
          <Sheet open onOpenChange={(next) => !next && setOpen(null)} title="Review" className="max-w-lg">
            <div className="space-y-6 p-5">
              {head(open)}
              {open.review && <p className="whitespace-pre-line break-words text-lg leading-relaxed">{open.review}</p>}
              <Facts items={[['From', writer(open)], ['About', kind === 'doctors' ? subject(open) : BRAND], ['Specialty', open.doctor?.specialization], ['Role', open.role], ['Written on', day(open)]]} />
              <div className="flex flex-wrap gap-2 border-t pt-5">{actions(open)}</div>
            </div>
          </Sheet>
        )}
        {data.pages > 1 && (
          <nav aria-label="Pages" className="mt-5 flex items-center justify-center gap-3">
            <Button size="icon" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Newer"><ChevronLeft /></Button>
            <span className="text-sm">Page {page} of {data.pages}</span>
            <Button size="icon" variant="outline" disabled={page === data.pages} onClick={() => setPage(page + 1)} aria-label="Older"><ChevronRight /></Button>
          </nav>
        )}
      </div>
    </div>
  );
};

export default AdminRatings;
