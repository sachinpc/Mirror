/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, ChangeEvent } from 'react';
import { motion } from 'framer-motion';
import { applyStyleFromImage } from './services/geminiService';
import PolaroidCard from './components/PolaroidCard';
import Footer from './components/Footer';

type ImageStatus = 'pending' | 'done' | 'error';
interface GeneratedImage {
    status: ImageStatus;
    url?: string;
    error?: string;
}

const primaryButtonClasses = "font-permanent-marker text-xl text-center text-black bg-yellow-400 py-3 px-8 rounded-sm transform transition-transform duration-200 hover:scale-105 hover:-rotate-2 hover:bg-yellow-300 shadow-[2px_2px_0px_2px_rgba(0,0,0,0.2)] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none disabled:hover:bg-yellow-400";
const secondaryButtonClasses = "font-permanent-marker text-xl text-center text-white bg-white/10 backdrop-blur-sm border-2 border-white/80 py-3 px-8 rounded-sm transform transition-transform duration-200 hover:scale-105 hover:rotate-2 hover:bg-white hover:text-black";

function App() {
    const [styleImage, setStyleImage] = useState<string | null>(null);
    const [personImage, setPersonImage] = useState<string | null>(null);
    const [resultImage, setResultImage] = useState<GeneratedImage | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [appState, setAppState] = useState<'idle' | 'generating' | 'results-shown'>('idle');

    const handleImageUpload = (setter: React.Dispatch<React.SetStateAction<string | null>>) => (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            const reader = new FileReader();
            reader.onloadend = () => {
                setter(reader.result as string);
                setResultImage(null); // Clear previous result when a new image is uploaded
                setAppState('idle');
            };
            reader.readAsDataURL(file);
        }
    };

    const handleGenerateClick = async () => {
        if (!styleImage || !personImage) return;

        setIsLoading(true);
        setAppState('generating');
        setResultImage({ status: 'pending' });

        try {
            const resultUrl = await applyStyleFromImage(styleImage, personImage);
            setResultImage({ status: 'done', url: resultUrl });
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
            setResultImage({ status: 'error', error: errorMessage });
            console.error(`Failed to generate image:`, err);
        }

        setIsLoading(false);
        setAppState('results-shown');
    };

    const handleReset = () => {
        setStyleImage(null);
        setPersonImage(null);
        setResultImage(null);
        setIsLoading(false);
        setAppState('idle');
    };

    const handleDownloadResult = () => {
        if (resultImage?.status === 'done' && resultImage.url) {
            const link = document.createElement('a');
            link.href = resultImage.url;
            link.download = `style-swap-result.jpg`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    };


    return (
        <main className="bg-black text-neutral-200 min-h-screen w-full flex flex-col items-center justify-center p-4 pb-24 overflow-x-hidden relative">
            <div className="absolute top-0 left-0 w-full h-full bg-grid-white/[0.05]"></div>
            
            <div className="z-10 flex flex-col items-center justify-center w-full h-full flex-1">
                <div className="text-center mb-10 px-4">
                    <h1 className="text-6xl md:text-8xl font-caveat font-bold text-neutral-100">Style Swap</h1>
                    <p className="font-permanent-marker text-neutral-300 mt-2 text-xl tracking-wide">AI wardrobe change. Your photo, new style.</p>
                </div>

                {/* --- UPLOAD and GENERATE Section --- */}
                {appState === 'idle' && (
                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5 }}
                        className="flex flex-col items-center w-full"
                    >
                        <div className="flex flex-col md:flex-row items-start justify-center gap-8 md:gap-12 w-full max-w-4xl px-4">
                            {/* Style Image Upload */}
                            <div className="flex flex-col items-center gap-4 w-full md:w-1/2">
                                <label htmlFor="style-upload" className="cursor-pointer group transform hover:scale-105 transition-transform duration-300">
                                    <PolaroidCard
                                        imageUrl={styleImage}
                                        caption="Source Style"
                                        placeholderText="Upload Style Photo"
                                        status="done"
                                    />
                                </label>
                                <input id="style-upload" type="file" className="hidden" accept="image/png, image/jpeg, image/webp" onChange={handleImageUpload(setStyleImage)} />
                                <p className="font-permanent-marker text-neutral-500 text-center text-lg">
                                    Upload an image for the clothing style.
                                </p>
                            </div>

                            {/* Person Image Upload */}
                            <div className="flex flex-col items-center gap-4 w-full md:w-1/2">
                                <label htmlFor="person-upload" className="cursor-pointer group transform hover:scale-105 transition-transform duration-300">
                                    <PolaroidCard
                                        imageUrl={personImage}
                                        caption="Your Photo"
                                        placeholderText="Upload Your Photo"
                                        status="done"
                                    />
                                </label>
                                <input id="person-upload" type="file" className="hidden" accept="image/png, image/jpeg, image/webp" onChange={handleImageUpload(setPersonImage)} />
                                <p className="font-permanent-marker text-neutral-500 text-center text-lg">
                                    Upload a photo of the person.
                                </p>
                            </div>
                        </div>

                        <div className="mt-10">
                            <button onClick={handleGenerateClick} disabled={!styleImage || !personImage || isLoading} className={primaryButtonClasses}>
                                Generate
                            </button>
                        </div>
                    </motion.div>
                )}
                
                {/* --- RESULTS Section --- */}
                {(appState === 'generating' || appState === 'results-shown') && (
                     <div className="flex flex-col items-center w-full">
                         <motion.div
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ type: 'spring', stiffness: 100 }}
                         >
                            <PolaroidCard
                                caption="Your Style Swap"
                                status={resultImage?.status || 'pending'}
                                imageUrl={resultImage?.url}
                                error={resultImage?.error}
                                onShake={handleGenerateClick} // Shaking regenerates
                                onDownload={handleDownloadResult}
                            />
                         </motion.div>
                         
                         <div className="h-20 mt-8 flex items-center justify-center">
                            {appState === 'results-shown' && (
                                <motion.div 
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.5, delay: 0.2 }}
                                    className="flex flex-col sm:flex-row items-center gap-4"
                                >
                                    <button 
                                        onClick={handleDownloadResult} 
                                        className={primaryButtonClasses}
                                    >
                                        Download Image
                                    </button>
                                    <button onClick={handleReset} className={secondaryButtonClasses}>
                                        Start Over
                                    </button>
                                </motion.div>
                            )}
                            {appState === 'generating' && (
                                <p className="font-permanent-marker text-neutral-400 text-lg animate-pulse">
                                    Swapping styles...
                                </p>
                            )}
                        </div>
                    </div>
                )}
            </div>
            <Footer />
        </main>
    );
}

export default App;
