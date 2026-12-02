import {useParams} from 'react-router-dom'
import CurriculumCourse from './CurriculumCourse'
export default function Course(){const {id}=useParams();return <CurriculumCourse key={id} id={id}/>}
