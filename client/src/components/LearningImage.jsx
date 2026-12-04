import {SignImage} from './SignMedia'
export default function LearningImage({path,label,onAvailabilityChange}){
 return <div className="exercise-choice-image"><SignImage image={{image_path:path,alt_text:label}} onAvailabilityChange={onAvailabilityChange}/></div>
}
