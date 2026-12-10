/**
 * Premium Animation System
 * Spring-physics based animations with staggered reveals
 * No external dependencies - pure CSS + JS for maximum performance
 */

export class PremiumAnimations {
  private observers: IntersectionObserver[] = [];
  private springInstances: Map<Element, number> = new Map();

  /**
   * Initialize scroll-triggered reveal animations
   */
  initScrollReveal(): void {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            this.revealElement(entry.target as HTMLElement);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -50px 0px' }
    );

    document.querySelectorAll('[data-reveal]').forEach((el) => {
      observer.observe(el);
    });

    this.observers.push(observer);
  }

  /**
   * Reveal an element with spring animation
   */
  revealElement(el: HTMLElement): void {
    const delay = Number(el.dataset.revealDelay || 0);
    const direction = el.dataset.reveal || 'up';

    setTimeout(() => {
      el.style.transition = 'all 0.8s cubic-bezier(0.16, 1, 0.3, 1)';
      el.style.opacity = '1';
      el.style.transform = 'translate3d(0, 0, 0) scale(1)';
    }, delay);
  }

  /**
   * Spring-based counter animation for stats
   */
  animateCounter(el: HTMLElement, target: number, duration = 2000): void {
    const start = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // ease out expo
      const eased = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      const current = Math.floor(start + (target - start) * eased);

      el.textContent = current.toLocaleString();

      if (progress < 1) {
        this.springInstances.set(el, requestAnimationFrame(tick));
      }
    };

    this.springInstances.set(el, requestAnimationFrame(tick));
  }

  /**
   * Magnetic button effect - button follows cursor
   */
  initMagneticButtons(): void {
    document.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((btn) => {
      btn.addEventListener('mousemove', (e: MouseEvent) => {
        const rect = btn.getBoundingClientRect();
        const x = e.clientX - rect.left - rect.width / 2;
        const y = e.clientY - rect.top - rect.height / 2;

        btn.style.transform = `translate(${x * 0.3}px, ${y * 0.3}px)`;
      });

      btn.addEventListener('mouseleave', () => {
        btn.style.transform = 'translate(0, 0)';
      });
    });
  }

  /**
   * Parallax effect for floating elements
   */
  initParallax(): void {
    const elements = document.querySelectorAll<HTMLElement>('[data-parallax]');
    if (elements.length === 0) return;

    let ticking = false;

    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const scrollY = window.scrollY;

          elements.forEach((el) => {
            const speed = Number(el.dataset.parallax || 0.1);
            const offset = scrollY * speed;
            el.style.transform = `translate3d(0, ${offset}px, 0)`;
          });

          ticking = false;
        });
        ticking = true;
      }
    });
  }

  /**
   * Text scramble effect for headings
   */
  scrambleText(el: HTMLElement, finalText: string): void {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*';
    let iteration = 0;
    const interval = setInterval(() => {
      el.textContent = finalText
        .split('')
        .map((letter, index) => {
          if (index < iteration) return finalText[index];
          return chars[Math.floor(Math.random() * chars.length)];
        })
        .join('');

      if (iteration >= finalText.length) clearInterval(interval);
      iteration += 1 / 3;
    }, 30);
  }

  /**
   * Cursor glow effect
   */
  initCursorGlow(): void {
    const glow = document.createElement('div');
    glow.className = 'cursor-glow';
    glow.style.cssText = `
      position: fixed;
      width: 600px;
      height: 600px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(59,130,246,0.15) 0%, transparent 70%);
      pointer-events: none;
      z-index: 9999;
      transform: translate(-50%, -50%);
      transition: opacity 0.3s;
      mix-blend-mode: screen;
    `;
    document.body.appendChild(glow);

    let mouseX = 0, mouseY = 0;
    let glowX = 0, glowY = 0;

    document.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    });

    const animate = () => {
      glowX += (mouseX - glowX) * 0.1;
      glowY += (mouseY - glowY) * 0.1;
      glow.style.left = `${glowX}px`;
      glow.style.top = `${glowY}px`;
      requestAnimationFrame(animate);
    };
    animate();
  }

  /**
   * 3D tilt effect for cards
   */
  initTiltCards(): void {
    document.querySelectorAll<HTMLElement>('[data-tilt]').forEach((card) => {
      card.style.transformStyle = 'preserve-3d';

      card.addEventListener('mousemove', (e: MouseEvent) => {
        const rect = card.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        const centerX = rect.width / 2;
        const centerY = rect.height / 2;

        const rotateX = ((y - centerY) / centerY) * -10;
        const rotateY = ((x - centerX) / centerX) * 10;

        card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(1.02, 1.02, 1.02)`;
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
      });
    });
  }

  /**
   * Smooth scroll with momentum
   */
  initSmoothScroll(): void {
    document.documentElement.style.scrollBehavior = 'smooth';
  }

  /**
   * Initialize all premium animations
   */
  initAll(): void {
    this.initScrollReveal();
    this.initMagneticButtons();
    this.initParallax();
    this.initCursorGlow();
    this.initTiltCards();
    this.initSmoothScroll();
  }

  /**
   * Cleanup all observers
   */
  destroy(): void {
    this.observers.forEach((o) => o.disconnect());
    this.springInstances.forEach((id) => cancelAnimationFrame(id));
    this.observers = [];
    this.springInstances.clear();
  }
}
