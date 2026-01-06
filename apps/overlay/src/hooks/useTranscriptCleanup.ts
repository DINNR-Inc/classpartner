import { useState, useCallback, useRef } from 'react';
import type { TranscriptSegment } from './useTranscription';

interface CleanedBlock {
    timeKey: string;
    timestamp: string;
    cleanedText: string;
    isCleanedUp: boolean;
}

/**
 * Hook for block-by-block transcript cleanup.
 * 
 * When the minute changes (e.g., 2:00 -> 2:01), the previous minute's block
 * is sent to the AI for cleanup. This happens progressively as the lecture goes on.
 * 
 * Uses a lightweight model (MiniMax via OpenRouter) for fast, cheap cleanup.
 */
export function useTranscriptCleanup() {
    const [cleanedBlocks, setCleanedBlocks] = useState<Map<string, CleanedBlock>>(new Map());
    const [isProcessing, setIsProcessing] = useState(false);
    const [currentMinuteKey, setCurrentMinuteKey] = useState<string>('');
    const processingQueue = useRef<Set<string>>(new Set());
    const lastProcessedKey = useRef<string>('');

    // Process a single block
    const cleanupBlock = useCallback(async (timeKey: string, timestamp: string, rawText: string, segmentIds?: string[]) => {
        // Skip if already processing or already cleaned
        if (processingQueue.current.has(timeKey)) return;
        if (cleanedBlocks.has(timeKey) && cleanedBlocks.get(timeKey)?.isCleanedUp) return;

        processingQueue.current.add(timeKey);
        setIsProcessing(true);

        try {
            console.log(`[CLEANUP] Cleaning block ${timeKey}:`, rawText.substring(0, 50) + '...');

            if (!window.ai?.cleanupTranscript) {
                console.warn('[CLEANUP] cleanupTranscript API not available');
                return;
            }

            const result = await window.ai.cleanupTranscript(rawText);

            if (result?.success && result?.result) {
                const cleanedBlock: CleanedBlock = {
                    timeKey,
                    timestamp,
                    cleanedText: result.result,
                    isCleanedUp: true,
                };

                setCleanedBlocks(prev => {
                    const newMap = new Map(prev);
                    newMap.set(timeKey, cleanedBlock);
                    return newMap;
                });

                console.log(`[CLEANUP] Block ${timeKey} cleaned successfully`);

                // Save cleaned text to database if we have segment IDs
                if (segmentIds && segmentIds.length > 0 && window.transcriptStorage?.updateSegmentText) {
                    try {
                        const updateResult = await window.transcriptStorage.updateSegmentText(segmentIds, result.result);
                        if (updateResult.success) {
                            console.log(`[CLEANUP] Saved ${updateResult.updatedCount} cleaned segments to database for block ${timeKey}`);
                        } else {
                            console.error(`[CLEANUP] Failed to save cleaned text to database:`, updateResult.error);
                        }
                    } catch (dbError) {
                        console.error(`[CLEANUP] Error saving to database:`, dbError);
                    }
                }
            } else {
                console.warn(`[CLEANUP] Block ${timeKey} cleanup failed:`, result?.error);
            }
        } catch (error) {
            console.error(`[CLEANUP] Error cleaning block ${timeKey}:`, error);
        } finally {
            processingQueue.current.delete(timeKey);
            setIsProcessing(processingQueue.current.size > 0);
        }
    }, [cleanedBlocks]);

    // Check if we've moved to a new minute and should clean the previous block
    const checkAndCleanPreviousBlock = useCallback((
        segments: TranscriptSegment[],
        _currentKey: string, // Not used directly but kept for API clarity
        previousKey: string,
        previousTimestamp: string
    ) => {
        if (!previousKey || previousKey === lastProcessedKey.current) return;

        // Get all segments for the previous minute
        const previousSegments = segments.filter(segment => {
            const segmentTime = new Date(segment.timestamp);
            const segmentMinuteKey = `${segmentTime.getHours().toString().padStart(2, '0')}:${segmentTime.getMinutes().toString().padStart(2, '0')}`;
            return segmentMinuteKey === previousKey;
        });

        if (previousSegments.length === 0) return;

        const rawText = previousSegments.map(s => s.text).join(' ');
        const segmentIds = previousSegments.map(s => s.id);
        lastProcessedKey.current = previousKey;

        // Clean the previous block and update database
        cleanupBlock(previousKey, previousTimestamp, rawText, segmentIds);
    }, [cleanupBlock]);

    // Main function to process segments and trigger cleanup when minute changes
    const processSegments = useCallback((segments: TranscriptSegment[]) => {
        if (segments.length === 0) return;

        // Get the current minute from the latest segment
        const latestSegment = segments[segments.length - 1];
        const latestTime = new Date(latestSegment.timestamp);
        const latestMinuteKey = `${latestTime.getHours().toString().padStart(2, '0')}:${latestTime.getMinutes().toString().padStart(2, '0')}`;

        // Check if minute changed
        if (latestMinuteKey !== currentMinuteKey && currentMinuteKey) {
            // Get timestamp for the previous minute (for display)
            const previousSegment = segments.find(segment => {
                const segmentTime = new Date(segment.timestamp);
                const segmentMinuteKey = `${segmentTime.getHours().toString().padStart(2, '0')}:${segmentTime.getMinutes().toString().padStart(2, '0')}`;
                return segmentMinuteKey === currentMinuteKey;
            });

            if (previousSegment) {
                const previousTime = new Date(previousSegment.timestamp);
                const previousTimestamp = previousTime.toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true,
                });

                // Trigger cleanup of the previous minute's block
                checkAndCleanPreviousBlock(segments, latestMinuteKey, currentMinuteKey, previousTimestamp);
            }
        }

        setCurrentMinuteKey(latestMinuteKey);
    }, [currentMinuteKey, checkAndCleanPreviousBlock]);

    // Cleanup remaining blocks when recording stops
    const cleanupRemainingBlocks = useCallback(async (segments: TranscriptSegment[]) => {
        if (segments.length === 0) return;

        // Group all segments by minute
        const blocksByMinute = new Map<string, { timestamp: string; texts: string[]; segmentIds: string[] }>();

        segments.forEach(segment => {
            const segmentTime = new Date(segment.timestamp);
            const minuteKey = `${segmentTime.getHours().toString().padStart(2, '0')}:${segmentTime.getMinutes().toString().padStart(2, '0')}`;
            const timestamp = segmentTime.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true,
            });

            if (!blocksByMinute.has(minuteKey)) {
                blocksByMinute.set(minuteKey, { timestamp, texts: [], segmentIds: [] });
            }
            const block = blocksByMinute.get(minuteKey)!;
            block.texts.push(segment.text);
            block.segmentIds.push(segment.id);
        });

        // Clean any blocks that haven't been cleaned yet
        for (const [timeKey, block] of blocksByMinute) {
            if (!cleanedBlocks.has(timeKey) || !cleanedBlocks.get(timeKey)?.isCleanedUp) {
                const rawText = block.texts.join(' ');
                await cleanupBlock(timeKey, block.timestamp, rawText, block.segmentIds);
            }
        }
    }, [cleanedBlocks, cleanupBlock]);

    // Get cleaned text for a specific block, or undefined if not cleaned
    const getCleanedText = useCallback((timeKey: string): string | undefined => {
        return cleanedBlocks.get(timeKey)?.cleanedText;
    }, [cleanedBlocks]);

    // Check if a block has been cleaned
    const isBlockCleaned = useCallback((timeKey: string): boolean => {
        return cleanedBlocks.get(timeKey)?.isCleanedUp ?? false;
    }, [cleanedBlocks]);

    // Reset state
    const reset = useCallback(() => {
        setCleanedBlocks(new Map());
        setCurrentMinuteKey('');
        lastProcessedKey.current = '';
        processingQueue.current.clear();
        setIsProcessing(false);
    }, []);

    return {
        processSegments,
        cleanupRemainingBlocks,
        getCleanedText,
        isBlockCleaned,
        isProcessing,
        reset,
        cleanedBlocks,
    };
}
