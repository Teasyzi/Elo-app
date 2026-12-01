        const resetBlackHoleParticle = particle => {
            if(!particle?.isConnected) return;
            particle.getAnimations?.().forEach(a=>a.cancel());
            particle.style.opacity='0';
            particle.style.transform='none';
            particle.style.left=`${4+Math.random()*92}%`;
            particle.style.top=`${4+Math.random()*90}%`;
            particle.style.width=particle.style.height=`${1+Math.random()*3}px`;
            setTimeout(()=>{ if(particle?.isConnected){ particle.style.opacity=''; particle.style.transform=''; } }, 700+Math.random()*2100);
        };
        const swallowBlackHoleParticle = (particle, hole, delay=0) => {
            if(!particle?.isConnected||!hole?.isConnected) return;
            const p=particle.getBoundingClientRect(), h=hole.getBoundingClientRect();
            const px=p.left+p.width/2, py=p.top+p.height/2, hx=h.left+h.width/2, hy=h.top+h.height/2;
            const dx=hx-px, dy=hy-py, angle=Math.atan2(dy,dx)*180/Math.PI, dist=Math.hypot(dx,dy), comet=particle.classList?.contains('elo-space-comet');
            const anim=particle.animate([
                {transform:'translate3d(0,0,0) rotate(0deg) scale(1)',opacity:comet?.9:.72,filter:'blur(0)',offset:0},
                {transform:`translate3d(${dx*.20}px,${dy*.18}px,0) rotate(${angle*.18}deg) scale(1.05)`,opacity:1,offset:.28},
                {transform:`translate3d(${dx*.48}px,${dy*.45}px,0) rotate(${angle*.55}deg) scaleX(${comet?1.9:2.4}) scaleY(.62)`,opacity:1,offset:.56},
                {transform:`translate3d(${dx*.78}px,${dy*.76}px,0) rotate(${angle}deg) scaleX(${comet?5.5:8.5}) scaleY(.12)`,opacity:.96,filter:'blur(.35px)',offset:.82},
                {transform:`translate3d(${dx}px,${dy}px,0) rotate(${angle}deg) scaleX(${comet?9:12}) scaleY(.018)`,opacity:0,filter:'blur(1.4px)',offset:1}
            ],{duration:(comet?1900:1250)+Math.min(1400,dist*1.45),delay,easing:'cubic-bezier(.12,.48,.08,1)',fill:'forwards'});
            anim.onfinish=()=>resetBlackHoleParticle(particle);
        };
        window.reactCelestialBlackHole = event => {
            event?.preventDefault?.(); event?.stopPropagation?.();
            const hole=event?.currentTarget, fx=hole?.closest?.('.fx-blackhole');
            if(!hole||!fx||fx.dataset.gravity==='1') return;
            fx.dataset.gravity='1'; hole.classList.add('is-feeding'); fx.classList.add('is-gravity-active');
            const particles=[...fx.querySelectorAll(':scope > .elo-space-particle')], comets=[...fx.querySelectorAll(':scope > .elo-space-comet')];
            const hr=hole.getBoundingClientRect(), hx=hr.left+hr.width/2, hy=hr.top+hr.height/2;
            particles.sort((a,b)=>{const ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();return Math.hypot(ar.left-hx,ar.top-hy)-Math.hypot(br.left-hx,br.top-hy)});
            const chosen=particles.slice(0,Math.min(30,particles.length));
            chosen.forEach((p,i)=>swallowBlackHoleParticle(p,hole,Math.floor(i/3)*190+(i%3)*70));
            comets.slice(0,2).forEach((c,i)=>swallowBlackHoleParticle(c,hole,650+i*520));
            setTimeout(()=>hole.classList.add('is-satiated'),1650);
            setTimeout(()=>{hole.classList.remove('is-feeding','is-satiated');fx.classList.remove('is-gravity-active');fx.dataset.gravity='0';},4600);
        };
