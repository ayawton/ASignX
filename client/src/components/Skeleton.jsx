import './Skeleton.css'

export function SkeletonBlock({ width = '100%', height = 16, radius = 'detail', tone = 'light', className = '', style }) {
 const radiusClass = radius === 'detail' ? '' : ` is-${radius}`
 const toneClass = tone === 'navy' ? ' is-navy' : ''
 return (
  <span
   aria-hidden="true"
   className={`skeleton-block${radiusClass}${toneClass}${className ? ` ${className}` : ''}`}
   style={{ width, height, ...style }}
  />
 )
}

export function SkeletonText({ lines = 2, lineHeight = 13, lastWidth = '68%', tone = 'light', className = '' }) {
 return (
  <div aria-hidden="true" className={`skeleton-text${className ? ` ${className}` : ''}`}>
   {Array.from({ length: lines }, (_, index) => (
    <SkeletonBlock
     key={index}
     width={index === lines - 1 && lines > 1 ? lastWidth : '100%'}
     height={lineHeight}
     tone={tone}
    />
   ))}
  </div>
 )
}

export function SkeletonGroup({ label = 'Loading content…', className = '', children }) {
 return (
  <div role="status" aria-busy="true" className={`skeleton-group${className ? ` ${className}` : ''}`}>
   <span className="skeleton-sr">{label}</span>
   {children}
  </div>
 )
}

export function WorkspaceShellSkeleton({ label = 'Loading your workspace…' }) {
 return (
  <SkeletonGroup label={label} className="skeleton-workspace">
   <div className="skeleton-workspace-head" aria-hidden="true">
    <SkeletonBlock width="120px" height={13} />
    <SkeletonBlock width="min(320px, 75%)" height={32} radius="control" />
    <SkeletonBlock width="min(460px, 90%)" height={14} />
   </div>
   <div className="skeleton-workspace-grid" aria-hidden="true">
    {Array.from({ length: 3 }, (_, index) => (
     <div key={index} className="skeleton-panel-card">
      <SkeletonBlock width="100%" height={116} radius="control" />
      <SkeletonBlock width="68%" height={20} />
      <SkeletonText lines={2} />
     </div>
    ))}
   </div>
  </SkeletonGroup>
 )
}

export function CourseListSkeleton({ count = 2, label = 'Loading your courses…' }) {
 return (
  <SkeletonGroup label={label}>
   {Array.from({ length: count }, (_, index) => (
    <div key={index} className="skeleton-course-row" aria-hidden="true">
     <SkeletonBlock width="100%" height={64} radius="control" />
     <div className="skeleton-text">
      <SkeletonBlock width="58%" height={18} />
      <SkeletonBlock width="42%" height={12} />
      <SkeletonBlock width="100%" height={7} radius="pill" />
     </div>
     <SkeletonBlock width="84px" height={16} />
    </div>
   ))}
  </SkeletonGroup>
 )
}

export function CourseGridSkeleton({ count = 3, label = 'Loading courses…', className = 'learner-catalog' }) {
 return (
  <SkeletonGroup label={label}>
   <div className={className} aria-hidden="true">
    {Array.from({ length: count }, (_, index) => (
     <div key={index} className="skeleton-course-card">
      <SkeletonBlock width="100%" height={148} radius="control" />
      <SkeletonBlock width="72%" height={20} />
      <SkeletonText lines={2} lastWidth="80%" />
      <SkeletonBlock width="140px" height={42} radius="control" />
     </div>
    ))}
   </div>
  </SkeletonGroup>
 )
}

export function BadgeGridSkeleton({ count = 8, gridClass = 'catalog-grid', label = 'Loading achievements…' }) {
 return (
  <SkeletonGroup label={label}>
   <div className={gridClass} aria-hidden="true">
    {Array.from({ length: count }, (_, index) => (
     <div key={index} className="skeleton-badge-card">
      <SkeletonBlock width={82} height={82} radius="circle" />
      <SkeletonBlock width="70%" height={18} />
      <SkeletonText lines={2} lineHeight={12} lastWidth="76%" />
     </div>
    ))}
   </div>
  </SkeletonGroup>
 )
}

export function LessonSkeleton({ label = 'Loading lesson…' }) {
 return (
  <SkeletonGroup label={label} className="skeleton-lesson-layout">
   <div className="skeleton-workspace-head" aria-hidden="true">
    <SkeletonBlock width="120px" height={13} />
    <SkeletonBlock width="min(360px, 80%)" height={34} radius="control" />
    <SkeletonBlock width="min(420px, 92%)" height={14} />
   </div>
   <div className="skeleton-journey-row" aria-hidden="true">
    <SkeletonBlock width={30} height={30} radius="circle" />
    <SkeletonBlock width="90px" height={12} />
    <SkeletonBlock width={30} height={30} radius="circle" />
    <SkeletonBlock width="90px" height={12} />
    <SkeletonBlock width={30} height={30} radius="circle" />
   </div>
   <div className="skeleton-panel-card" aria-hidden="true">
    <SkeletonBlock width="180px" height={24} />
    <SkeletonText lines={3} lastWidth="78%" />
    <div className="skeleton-video-box" />
    <SkeletonBlock width="210px" height={46} radius="control" />
   </div>
  </SkeletonGroup>
 )
}

export function VideoSkeleton({ label = 'Loading demonstration…' }) {
 return (
  <div role="status" aria-busy="true">
   <span className="skeleton-sr">{label}</span>
   <div className="skeleton-video-box" aria-hidden="true" />
  </div>
 )
}

export function FormPanelSkeleton({ fields = 4, label = 'Loading details…' }) {
 return (
  <SkeletonGroup label={label}>
   <div className="skeleton-form-stack" aria-hidden="true">
    <SkeletonBlock width="190px" height={24} />
    {Array.from({ length: fields }, (_, index) => (
     <div key={index} className="skeleton-field">
      <SkeletonBlock width="120px" height={13} />
      <SkeletonBlock width="100%" height={index === 1 ? 88 : 44} radius="control" />
     </div>
    ))}
    <SkeletonBlock width="150px" height={46} radius="control" />
   </div>
  </SkeletonGroup>
 )
}

export function StatRowSkeleton({ count = 3 }) {
 return (
  <div className="skeleton-stat-row" aria-hidden="true">
   {Array.from({ length: count }, (_, index) => (
    <div key={index} className="skeleton-stat-tile">
     <SkeletonBlock width={36} height={36} radius="control" />
     <div className="skeleton-text">
      <SkeletonBlock width="54%" height={26} />
      <SkeletonBlock width="78%" height={12} />
     </div>
    </div>
   ))}
  </div>
 )
}
