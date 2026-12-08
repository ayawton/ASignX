// Decorative stat illustrations share the approved blue, green, gold and orange palette.
export default function LearningStatIcon({ kind }) {
 return <svg className={`learning-stat-icon is-${kind}`} viewBox="0 0 72 72" aria-hidden="true" focusable="false">
  {kind === 'courses' && <>
   <path fill="var(--stat-icon-dark)" d="M7 19Q21 13 36 21Q51 13 65 19V58Q51 52 36 60Q21 52 7 58Z" />
   <path fill="var(--stat-icon)" d="M7 14Q21 8 36 17Q51 8 65 14V53Q51 47 36 55Q21 47 7 53Z" />
   <path d="M15 23Q23 21 29 25M15 33Q23 31 29 35M15 43Q23 41 29 45M43 25Q51 21 57 23M43 35Q51 31 57 33M43 45Q51 41 57 43" fill="none" stroke="var(--stat-icon-light)" strokeWidth="3.5" strokeLinecap="round" />
   <path fill="var(--stat-bookmark)" d="M47 47H57V66L52 62L47 66Z" />
  </>}
  {kind === 'lessons' && <>
   <rect x="10" y="13" width="49" height="49" rx="13" fill="var(--stat-icon-dark)" />
   <rect x="10" y="10" width="49" height="49" rx="13" fill="var(--stat-icon)" />
   <path d="M20 25L24 29L31 21M38 25H49M38 44H49" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
   <rect x="20" y="38" width="11" height="11" rx="3" fill="none" stroke="var(--stat-icon-light)" strokeWidth="3" />
   <path fill="var(--stat-icon-light)" d="M59 1L63 11L72 15L63 19L59 29L55 19L46 15L55 11Z" />
  </>}
  {kind === 'xp' && <>
   <path fill="var(--stat-icon)" d="M38 10Q40 8 41 12L47 28L63 34Q67 36 63 38L47 44L41 61Q39 65 37 61L31 44L14 38Q10 36 14 34L31 28Z" />
   <path fill="var(--stat-icon-light)" d="M15 3L18 11L26 14L18 17L15 25L12 17L4 14L12 11ZM59 48L62 55L69 58L62 61L59 68L56 61L49 58L56 55Z" />
  </>}
  {kind === 'streak' && <>
   <path fill="var(--stat-icon)" d="M39 3C56 15 52 25 55 29L61 22C76 45 62 66 37 67C13 68 5 48 15 30L22 21L27 33C37 24 42 16 39 3Z" />
   <path fill="var(--stat-icon-light)" d="M38 36C48 44 51 53 45 59C38 67 24 61 25 52C26 46 31 44 32 41L35 48C39 44 40 40 38 36Z" />
  </>}
 </svg>
}
