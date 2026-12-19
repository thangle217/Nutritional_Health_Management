import { CircleAlert, Inbox, LoaderCircle, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from './ui/button'

export function LoadingState() {
  return <div className="view-state" role="status"><LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden="true" /><p>Đang tải dữ liệu…</p></div>
}

export function EmptyState({ message = 'Chưa có dữ liệu.' }: { message?: string }) {
  return <div className="view-state"><Inbox aria-hidden="true" /><p>{message}</p></div>
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="view-state" role="alert"><CircleAlert aria-hidden="true" /><p>{message}</p>
    {onRetry && <Button variant="outline" onClick={onRetry}>Thử lại</Button>}</div>
}

export function ForbiddenState({ home = '/' }: { home?: string }) {
  return <div className="view-state" role="alert"><ShieldAlert aria-hidden="true" /><h1 className="text-xl font-bold">Bạn không có quyền truy cập</h1>
    <Button asChild variant="outline"><Link to={home}>Về trang chính</Link></Button></div>
}

export function NotFoundState({ home = '/' }: { home?: string }) {
  return (
    <section className="view-state">
      <h1 className="text-xl font-bold">Không tìm thấy trang</h1>
      <Button asChild variant="outline">
        <Link to={home}>{home === '/' ? 'Về trang chủ' : 'Về tổng quan'}</Link>
      </Button>
    </section>
  )
}
