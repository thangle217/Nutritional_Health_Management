import { useAuth } from '@/app/authContext'
import { StatusBadge } from '@/components/StatusBadge'
import { PortalLayout } from './PortalLayout'

export function PatientLayout() {
  const { user } = useAuth()
  const full = user?.portalAccess === 'FULL'
  return <PortalLayout title="Cổng bệnh nhân" home="/patient" banner={
    <div className="portal-banner">
      <StatusBadge label={full ? 'Cổng đầy đủ' : 'Cổng hạn chế'} tone={full ? 'success' : 'info'} />
      <p>{full ? 'Bạn đã được phân công bác sĩ theo dõi.' : 'Bạn sẽ có quyền truy cập đầy đủ sau khi được phân công bác sĩ.'}</p>
    </div>
  } />
}
