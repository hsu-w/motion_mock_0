import React, { 
  useRef,
  useEffect, 
  useMemo 
} from "react"
import {
  motion,
  useMotionValue,
  useTransform,
  useAnimationFrame,
  useSpring,
  useScroll,
  useVelocity
} from "motion/react";
import './App.css'


type MarqueeAlongPathProps = {
  path: string;
  baseVelocity: number;
  repeat?: number;
  children: React.ReactNode;
  zIndexBase?: number;
};
type MarqueeItemProps = {
  baseOffset: any;
  path: string;
  itemIndex: number;
  totalItems: number;
  repeatIndex: number;
  children: React.ReactNode;
  zIndexBase: number;
  isHovered: React.RefObject<boolean>;
};
/**
 * Wraps a number between a min and max value
 * @param min The minimum value
 * @param max The maximum value 
 * @param value The value to wrap
 * @returns The wrapped value between min and max
 */
const wrap = (min: number, max: number, value: number): number => {
  const range = max - min;
  return ((((value - min) % range) + range) % range) + min;
};
const svgSize = {
  w: 300,
  y: 139
}
const MarqueeAlongPath = ({
    children,
    repeat = 1,
    path,
    baseVelocity,
    zIndexBase = 0,
  }: MarqueeAlongPathProps) => {


  /* ************************ */
  const baseOffset = useMotionValue(0);
  const isHovered = useRef(false);


  const offset = useTransform(baseOffset, (v) => {
    return wrap(0, 100, v);
  }); //移動の距離 → % の 数値
  const springConfig = {
    stiffness: 100,
    damping: 20,
  };
  const hoverFactorValue = useMotionValue(1);
  const smoothHoverFactor = useSpring(hoverFactorValue, springConfig);
  const directionFactor = useRef(1);
  // Scroll tracking
  const { scrollY } = useScroll()

  const scrollVelocity = useVelocity(scrollY)

  // smooth out the scroll velocity
  const smoothScrollVelocity = useSpring(scrollVelocity, springConfig)
  const scrollVelocityFactor = useTransform(
    smoothScrollVelocity,
    [0, 1000],
    [0, 5],
    { clamp: false }
  );

  useAnimationFrame((_, delta) => {

    if (isHovered.current) {
      hoverFactorValue.set(0.1);
    } else {
      hoverFactorValue.set(1);
    }

    let moveBy = (baseVelocity * delta / 1000)  * smoothHoverFactor.get(); //瞬間移動距離の増えた量


    if (scrollVelocityFactor.get() < 0) {
      directionFactor.current = -1;
    } else if (scrollVelocityFactor.get() > 0) {
      directionFactor.current = 1;
    }
    moveBy += directionFactor.current * moveBy * scrollVelocityFactor.get();

    // const moveBy = 0.1; //瞬間移動距離の増えた量
    baseOffset.set(baseOffset.get() + moveBy * directionFactor.current); //移動の距離
  });
  /* ************************ */


  const wrapperRef = useRef<HTMLDivElement>(null);
  const marqueeContainerRef = useRef<HTMLDivElement>(null);

  //レスポンシブ
  useEffect(() => {
    // Scale method #1: CSS transform scale
    const updateScale = () => {
      const wrapper = wrapperRef.current;
      const marqueeContainer = marqueeContainerRef.current;
      if (!wrapper || !marqueeContainer) return;
      const scale = wrapper.clientWidth / svgSize.w;
      marqueeContainer.style.transform = `scale(${scale})`;
      marqueeContainer.style.transformOrigin = 'top left';
    };

    updateScale();
    window.addEventListener("resize", updateScale);
    return () => window.removeEventListener("resize", updateScale);
  }, []);













  //全部のカード
  const items = useMemo(() => {
    //リピートするカードのセット（例：７枚セット
    const childrenArray = React.Children.toArray(children);

    //ここでリピートを作る
    //0〜〜〜6 7〜〜〜13 14〜〜〜20
    return childrenArray.flatMap((child, childIndex) =>
      Array.from({ length: repeat }, (_, repeatIndex) => {
        const itemIndex = repeatIndex * childrenArray.length + childIndex;//全体の中での通し番号
        const key = `${childIndex}-${repeatIndex}`;//セットの中の何番ー何回目のリーピート
        return {
          child,
          childIndex,
          repeatIndex,
          itemIndex,
          key,
        };
      })
    );
  }, [children, repeat]);

  const size = `0 0 ${svgSize.w} ${svgSize.y}`;
  return (
    <div className="container" ref={wrapperRef}>
      <svg
        width="100%"
        height="100%"
        viewBox={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d={path} stroke="transparent" fill="none" />
      </svg>
      
      {/**
       * 配列を使用してitemsメイン コンポーネント内の要素をレンダリングします
       */}
      <div className="marquee-container" ref={marqueeContainerRef}>
        {items.map(({ child, repeatIndex, itemIndex, key }) => {
          return (
            <MarqueeItem
              key={key}
              baseOffset={offset}
              path={path}
              itemIndex={itemIndex}
              totalItems={items.length}
              repeatIndex={repeatIndex}
              zIndexBase={zIndexBase}
              isHovered={isHovered}
            >
              {child}
            </MarqueeItem>
          );
        })}
      </div>

    </div>
  );
};
const MarqueeItem = ({ 
  baseOffset, 
  path, 
  itemIndex, 
  totalItems, 
  repeatIndex, 
  children,
  zIndexBase,
  isHovered }
  : MarqueeItemProps) => {
  const itemOffset = useTransform(baseOffset, (v: number) => {
    // Distribute items evenly along the path
    
    const position = (itemIndex * 100) / totalItems;
    // const position = itemIndex * 3.5;
    const wrappedValue = wrap(0, 100, v + position);
    return `${wrappedValue}%`;
  });

  const zIndex = useTransform(itemOffset, (v) => {
    const progress = parseFloat(v.replace("%", ""));
    return Math.floor(zIndexBase + progress);
  });
  const opacity = useTransform(itemOffset, (v) => {
    const progress = parseFloat(v.replace("%", "")) / 100;
    // this is just a nice curve which goes from 0 to 1 super quick, holds at 1 for a while, then goes back to 0
    // makes the items fade in and out at the edges of the path
    const x = 2 * progress - 1;
    return Math.pow(1 - Math.pow(Math.abs(x), 10), 2);
  });


  return (
    <motion.div
      className="marquee-item"
      style={{
        offsetPath: `path('${path}')`,
        offsetDistance: itemOffset,
        offsetRotate: "auto",
        zIndex: zIndex,
        opacity: opacity,
      }}
      aria-hidden={repeatIndex > 0}

      onHoverStart={() => (isHovered.current = true)}
      onHoverEnd={() => (isHovered.current = false)}
    >
      {children}
    </motion.div>
  );
};
const path =
  "M.37,51.57c12.24,13.66,30.97,25.19,46.47,24.03,45.97-3.45,34.23-36.12,59.3-57.75C125.91.8,182.08-14.04,209.64,26.38c11.63,17.05,2.71,120.16-47.67,112.4-26.9-4.14-58.14-43.41-21.32-77.91,22.18-20.78,53.49,1.94,74.42,18.6,7.65,6.09,24.03,30.62,43.02,31.4,16.68.68,15.89-3.49,42.29-.39";




const Card = ({ index }: { index: number }) => {
  const random = Math.floor(Math.random() * 1000);
  const url = `https://picsum.photos/200?${random}`;
  return (
    <div className="card" data-index={`${index}`}>
      <img src={url}/>
    </div>
  );
};


function App() {
  return (
    <>
      <section className="sec-top"></section>
      <MarqueeAlongPath path={path} baseVelocity={5} repeat={4}>
        {[...Array(7)].map((_, i) => (
          <Card key={i} index={i} />
        ))}
      </MarqueeAlongPath>
      <section className="sec-bottom"></section>
    </>
  )
}

export default App
