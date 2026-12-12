import type {ReactNode} from 'react';
import {Minus, Plus, RotateCcw, SlidersHorizontal} from 'lucide-react';
import {controls, type ExperimentId} from './experiments';

export type ModelProps = {
  strata: boolean;
  reset: () => void;
  t: (english: string, chinese: string) => string;
  values: number[];
  set: (index: number, value: number) => void;
  replace: (values:number[]) => void;
  predictionIndex: number | null;
  predict: (index:number|null) => void;
  explored: boolean;
};
type LayoutProps = {
  model: ModelProps;
  question: string;
  diagram: ReactNode;
  children: ReactNode;
  metrics: [string, string][];
  explanation: string;
  prediction?: {prompt:string; options:string[]; answer:number; feedback:string};
};

export const gold = '#ffc363';
export const blue = '#85e4df';
export const range = (n: number) => Array.from({length:n}, (_, i) => i);

export function Layout({model, question, diagram, children, metrics, explanation, prediction}: LayoutProps) {
  const {t, strata, reset, predictionIndex, predict, explored} = model;
  return <>
    <div className="lab-question">{question}</div>
    {prediction && <div className="lab-predict">
      <div>
        <strong>{explored ? t('Observation','观察结果') : t('Optional prediction','预测一下（可选）')}</strong>
        {prediction.prompt}
      </div>
      {explored ? <div className="lab-result" role="status">
        {predictionIndex === null ? <b>{prediction.options[prediction.answer]}</b> :
          <span>{predictionIndex === prediction.answer
            ? t('Your prediction of “'+prediction.options[predictionIndex]+'” matches the model.',
                '你的预测“'+prediction.options[predictionIndex]+'”与模型结果一致。')
            : t('You chose “'+prediction.options[predictionIndex]+'”. The model gives “'+prediction.options[prediction.answer]+'”.',
                '你选择了“'+prediction.options[predictionIndex]+'”，模型给出的结果是“'+prediction.options[prediction.answer]+'”。')}
          </span>}
        {prediction.feedback}
      </div> : <div className="lab-options" role="group" aria-label={prediction.prompt}>
        {prediction.options.map((choice,i) => <button key={i} type="button" aria-pressed={predictionIndex === i}
          onClick={()=>predict(predictionIndex === i ? null : i)}>{choice}</button>)}
      </div>}
    </div>}
    <div className="lab-grid">
      <div className="lab-screen">
        {diagram}
        <div className="lab-metrics" role="status">
          {metrics.map(([label, value]) => <div key={label}><span>{label}</span><b key={value}>{value}</b></div>)}
        </div>
      </div>
      <div className="lab-inputs">
        {strata && <div className="sl-control-head">
          <h2><SlidersHorizontal size={16}/>{t('Controls','实验控制')}</h2>
          <button type="button" onClick={reset}><RotateCcw size={15}/>{t('Reset','重置')}</button>
        </div>}
        {children}
      </div>
    </div>
    {(!prediction || explored) && <p className="lab-explain">{strata && <strong>{t('What’s happening?','原理探究')}</strong>}{explanation}</p>}
  </>;
}

export function Drawing({label, children}: {label:string; children: ReactNode}) {
  return <svg className="lab-drawing" role="img" aria-label={label} viewBox="0 0 480 240">
    {children}
  </svg>;
}

export function Key({items}: {items: [string, string][]}) {
  return <div className="lab-key">{items.map(([label, color]) =>
    <span key={label}><i style={{backgroundColor:color}}/>{label}</span>
  )}</div>;
}

type ControlProps = {model:ModelProps; index:number; label:string};
export function Slider({model, index, label, id, format}: ControlProps & {
  id: ExperimentId; format: (n:number) => string;
}) {
  const [min, max] = controls[id][index];
  const value = model.values[index];
  const slider = <input type="range" aria-label={label} aria-valuetext={format(value)} min={min} max={max}
    value={value} onChange={event => model.set(index, event.currentTarget.valueAsNumber)}/>;
  if (model.strata) return <div className="lab-slider">
    <span>{label}<b>{format(value)}</b></span>
    <div className="sl-adjust">
      <button type="button" aria-label={model.t('Decrease ','减小')+label} disabled={value<=min} onClick={()=>model.set(index,value-1)}><Minus size={15}/></button>
      {slider}
      <button type="button" aria-label={model.t('Increase ','增大')+label} disabled={value>=max} onClick={()=>model.set(index,value+1)}><Plus size={15}/></button>
    </div>
  </div>;
  return <label className="lab-slider">
    <span>{label}<b>{format(value)}</b></span>
    {slider}
  </label>;
}

export function Choices({model, index, label, options}: ControlProps & {options:string[]}) {
  return <div className="lab-group" role="group" aria-label={label}>
    <b>{label}</b>
    <div className="lab-options">{options.map((option, i) =>
      <button type="button" key={i} aria-pressed={model.values[index] === i}
        onClick={() => model.set(index, i)}>{option}</button>
    )}</div>
  </div>;
}
