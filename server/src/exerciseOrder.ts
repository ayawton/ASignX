import { randomInt } from 'node:crypto';

export function shuffled<T>(items:readonly T[],pick:(max:number)=>number=randomInt):T[]{
 const result=[...items];
 for(let i=result.length-1;i>0;i--){const j=pick(i+1);[result[i],result[j]]=[result[j]!,result[i]!];}
 return result;
}
