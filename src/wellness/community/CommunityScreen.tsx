import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Button, Card } from '../../components/UI';
import { useAppContext } from '../../context/AppContext';
import { anchorRequest, deviceToken } from './anchorApi';

interface Post {
  id: number;
  body: string;
  own: boolean;
  status: 'pending' | 'approved' | 'rejected';
  created_at: number;
}

interface Thread extends Post { replies: Post[] }
interface Feed { threads: Thread[]; submissions: Post[]; before: number | null }

function CommunityPost({ post, onRemove, onReport }: { post: Post; onRemove: () => void; onReport: (reason: string) => void }) {
  const [reporting, setReporting] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  return (
    <div className="space-y-2">
      <p className="text-xs text-on-surface-variant">{post.own ? 'Your message' : 'Anonymous member'} · {new Date(post.created_at * 1000).toLocaleDateString()}</p>
      <p className="whitespace-pre-wrap break-words">{post.body}</p>
      {post.own && !confirmRemove && (
        <button type="button" className="text-sm underline" onClick={() => setConfirmRemove(true)}>Remove my message</button>
      )}
      {confirmRemove && (
        <div className="flex gap-2">
          <Button variant="danger" onClick={() => { onRemove(); setConfirmRemove(false); }}>Confirm removal</Button>
          <Button variant="ghost" onClick={() => setConfirmRemove(false)}>Keep message</Button>
        </div>
      )}
      {!post.own && post.status === 'approved' && (
        reporting ? (
          <form className="flex flex-wrap gap-2" onSubmit={event => {
            event.preventDefault();
            onReport(String(new FormData(event.currentTarget).get('reason')));
            setReporting(false);
          }}>
            <label className="text-sm">Reason
              <select name="reason" className="ml-2 rounded-lg border border-border bg-background p-2">
                {['privacy', 'unsafe advice', 'harassment', 'spam', 'other'].map(reason => <option key={reason}>{reason}</option>)}
              </select>
            </label>
            <Button type="submit" variant="outline">Send report</Button>
            <Button variant="ghost" onClick={() => setReporting(false)}>Cancel</Button>
          </form>
        ) : <button type="button" className="text-sm underline" onClick={() => setReporting(true)}>Report message</button>
      )}
    </div>
  );
}

export function CommunityScreen({ onSOS }: { onSOS: () => void }) {
  const { accountId } = useAppContext();
  const [feed, setFeed] = useState<Feed>();
  const [draft, setDraft] = useState('');
  const [reply, setReply] = useState<Thread>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async (before?: number) => {
    setError('');
    try {
      const token = deviceToken(accountId, 'community');
      const page = await anchorRequest<Feed>(`/community${before ? `?before=${before}` : ''}`, { token });
      setFeed(previous => before && previous
        ? { ...page, threads: [...previous.threads, ...page.threads] } : page);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not open the community.');
    }
  }, [accountId]);

  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      await anchorRequest('/community', {
        token: deviceToken(accountId, 'community'), method: 'POST',
        body: { body: draft, ...(reply ? { parent_id: reply.id } : {}) },
      });
      setDraft('');
      setReply(undefined);
      setMessage('Submitted privately for moderator review.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit your message.');
    } finally {
      setSubmitting(false);
    }
  }

  function makePost(post: Post) {
    return <CommunityPost post={post} onRemove={async () => {
      setError('');
      try {
        await anchorRequest(`/community/${post.id}`, { token: deviceToken(accountId, 'community'), method: 'DELETE' });
        await load();
      } catch {
        setError('Could not remove the message.');
      }
    }} onReport={async reason => {
      setError('');
      try {
        await anchorRequest(`/community/${post.id}/report`, { token: deviceToken(accountId, 'community'), method: 'POST', body: { reason } });
        setMessage('Report sent for review.');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not send the report.');
      }
    }} />;
  }

  return (
    <section className="space-y-5">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">Safe Space</h1>
        <p className="text-on-surface-variant">Share coping experiences anonymously with other members. Moderators review every message before publishing.</p>
        <Button variant="outline" onClick={onSOS}>Open Crisis Mode</Button>
      </header>
      <Card className="space-y-3">
        <h2 className="text-xl font-bold">{reply ? `Reply to discussion #${reply.id}` : 'Share with the community'}</h2>
        <p className="text-sm">Share your own experience. Leave out names, contact details, account information, and medical advice.</p>
        <form className="space-y-3" onSubmit={submit}>
          <label className="block text-sm">Community message
            <textarea minLength={12} maxLength={1000} required rows={4} value={draft}
              className="mt-1 block w-full rounded-lg border border-border bg-background p-3"
              onChange={event => setDraft(event.target.value)} />
          </label>
          <Button type="submit" disabled={submitting || !feed || draft.trim().length < 12}>Submit for review</Button>
          {reply && <Button variant="ghost" onClick={() => setReply(undefined)}>Cancel reply</Button>}
        </form>
      </Card>
      {error && <div className="space-y-2"><p role="alert" className="text-error">{error}</p><Button variant="outline" onClick={() => void load()}>Retry connection</Button></div>}
      {message && <p role="status" className="text-sm">{message}</p>}
      {feed?.submissions.length ? (
        <Card className="space-y-4">
          <h2 className="font-bold">Your review queue</h2>
          {feed.submissions.map(post => <article className="space-y-2" key={post.id}>
            <p className="text-sm font-semibold">{post.status === 'pending' ? 'Awaiting moderator review' : 'Not published'}</p>
            {makePost(post)}
          </article>)}
        </Card>
      ) : null}
      {feed?.threads.length === 0 && <p className="text-sm text-on-surface-variant">No approved discussions yet.</p>}
      {feed?.threads.map(thread => (
        <Card className="space-y-4" key={thread.id}>
          {makePost(thread)}
          {thread.replies.map(post => <article className="border-l-2 border-border pl-3" key={post.id}>{makePost(post)}</article>)}
          <Button variant="outline" onClick={() => { setReply(thread); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Reply to this discussion</Button>
        </Card>
      ))}
      {feed?.before && <Button variant="ghost" onClick={() => void load(feed.before ?? undefined)}>Load older discussions</Button>}
    </section>
  );
}
