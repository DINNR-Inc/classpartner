'use client'
import dynamic from 'next/dynamic'
import Image from 'next/image'

// Dynamically import the button to ensure it works with onborda provider
const TourStartButton = dynamic(
    () => import("@/components/onboarding/TourStartButton"),
    { ssr: false }
)

export default function HeroSection() {
    return (
        <div id="onboarding-hero-section" className="relative overflow-hidden rounded-2xl border bg-card">
            {/* Decorative background */}
            <div
                aria-hidden
                className="z-2 absolute inset-0 isolate opacity-50">
                <div className="w-140 h-320 -translate-y-87.5 absolute left-0 top-0 -rotate-45 rounded-full bg-[radial-gradient(68.54%_68.72%_at_55.02%_31.46%,hsla(0,0%,85%,.08)_0,hsla(0,0%,55%,.02)_50%,hsla(0,0%,45%,0)_80%)]" />
                <div className="h-320 absolute left-0 top-0 w-60 -rotate-45 rounded-full bg-[radial-gradient(50%_50%_at_50%_50%,hsla(0,0%,85%,.06)_0,hsla(0,0%,45%,.02)_80%,transparent_100%)] [translate:5%_-50%]" />
            </div>

            <section className="overflow-hidden">
                <div className="relative mx-auto max-w-5xl px-6 pt-12 lg:pt-10">
                    <div className="relative z-10 mx-auto max-w-2xl text-center">
                        <h1
                            className="text-balance text-3xl font-light md:text-4xl lg:text-5xl tracking-tight"
                            style={{ fontFamily: 'Work Sans, sans-serif' }}>
                            Start{' '}
                            <span className="text-primary">
                                Transcribing
                            </span>
                        </h1>
                        <p className="text-muted-foreground mx-auto my-6 max-w-2xl text-lg">
                            Start a new session to get real-time transcription, smart summaries, and actionable insights powered by Gemini.
                        </p>

                        <div className="flex justify-center">
                            <TourStartButton />
                        </div>
                    </div>
                </div>

                <div className="mx-auto max-w-5xl px-6">
                    <div className="perspective-distant pl-4 lg:pl-20">
                        <div className="lg:h-80 rotate-x-12 mask-b-from-60% mask-b-to-100% mask-r-from-80% skew-x-6 pl-4 pt-4">
                            <Image
                                className="rounded-xl border shadow-xl"
                                src="/home-ui.png"
                                alt="ClassPartner dashboard"
                                width={1440}
                                height={900}
                                priority
                            />
                        </div>
                    </div>
                </div>
            </section>
        </div>
    )
}
