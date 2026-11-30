import React from '../client/node_modules/react/index.js'
import { renderToStaticMarkup } from '../client/node_modules/react-dom/server.node.js'
import CourseCover from '../client/src/components/CourseCover.jsx'
import { BadgeArt } from '../client/src/components/Achievements.jsx'
export const cover = renderToStaticMarkup(<CourseCover course={{title:'Fingerspelling Foundations',cover_text:'Aa',cover_style:'pattern',cover_tone:'sky',cover_font:'outfit',cover_weight:'600',cover_size:100,cover_angle:-18,cover_density:5}} />)
export const badge = renderToStaticMarkup(<BadgeArt badge={{name:'First Lesson',metric:'completed_lessons',icon:'lesson',tier:'starter',badge_design:{version:1,border:'single',pattern:'solid',decoration:'none',finish:'classic'}}} />)
