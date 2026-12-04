import {useParams} from 'react-router-dom'
import CurriculumLesson from './CurriculumLesson'
export default function AccountLesson(){const {id}=useParams();return <CurriculumLesson key={id} id={id}/>}
