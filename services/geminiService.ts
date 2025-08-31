/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import { GoogleGenAI } from "@google/genai";
import type { GenerateContentResponse, GenerateContentParameters } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });


// --- Helper Functions ---

/**
 * Processes the Gemini API response, extracting the image or throwing an error if none is found.
 * @param response The response from the generateContent call.
 * @returns A data URL string for the generated image.
 */
function processGeminiResponse(response: GenerateContentResponse): string {
    const imagePartFromResponse = response.candidates?.[0]?.content?.parts?.find(part => part.inlineData);

    if (imagePartFromResponse?.inlineData) {
        const { mimeType, data } = imagePartFromResponse.inlineData;
        return `data:${mimeType};base64,${data}`;
    }

    const textResponse = response.text;
    console.error("API did not return an image. Response:", textResponse);
    throw new Error(`The AI model responded with text instead of an image: "${textResponse || 'No text response received.'}"`);
}

/**
 * A wrapper for the Gemini API call that includes a retry mechanism for internal server errors.
 * @param contents The contents object for the generateContent call.
 * @returns The GenerateContentResponse from the API.
 */
async function callGeminiWithRetry(contents: GenerateContentParameters['contents']): Promise<GenerateContentResponse> {
    const maxRetries = 3;
    const initialDelay = 1000;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await ai.models.generateContent({
                model: 'gemini-2.5-flash-image-preview',
                contents: contents,
            });
        } catch (error) {
            console.error(`Error calling Gemini API (Attempt ${attempt}/${maxRetries}):`, error);
            const errorMessage = error instanceof Error ? error.message : JSON.stringify(error);
            const isInternalError = errorMessage.includes('"code":500') || errorMessage.includes('INTERNAL');

            if (isInternalError && attempt < maxRetries) {
                const delay = initialDelay * Math.pow(2, attempt - 1);
                console.log(`Internal error detected. Retrying in ${delay}ms...`);
                await new Promise(resolve => setTimeout(resolve, delay));
                continue;
            }
            throw error; // Re-throw if not a retriable error or if max retries are reached.
        }
    }
    // This should be unreachable due to the loop and throw logic above.
    throw new Error("Gemini API call failed after all retries.");
}


/**
 * Generates an image by applying the style from a source image to a person in another image.
 * @param styleImageDataUrl A data URL string of the style source image.
 * @param personImageDataUrl A data URL string of the person's image.
 * @returns A promise that resolves to a base64-encoded image data URL of the generated image.
 */
export async function applyStyleFromImage(styleImageDataUrl: string, personImageDataUrl: string): Promise<string> {
    const styleMatch = styleImageDataUrl.match(/^data:(image\/\w+);base64,(.*)$/);
    if (!styleMatch) {
        throw new Error("Invalid style image data URL format.");
    }
    const [, styleMimeType, styleBase64Data] = styleMatch;

    const personMatch = personImageDataUrl.match(/^data:(image\/\w+);base64,(.*)$/);
    if (!personMatch) {
        throw new Error("Invalid person image data URL format.");
    }
    const [, personMimeType, personBase64Data] = personMatch;

    const textPart = {
        text: "Analyze the clothing and fashion style from the first image. Apply this style to the person in the second image. The person's face and features from the second image must be preserved. The output should be a photorealistic image of the person from the second image wearing the clothes from the first.",
    };

    const styleImagePart = {
        inlineData: { mimeType: styleMimeType, data: styleBase64Data },
    };

    const personImagePart = {
        inlineData: { mimeType: personMimeType, data: personBase64Data },
    };

    try {
        console.log("Attempting style transfer generation...");
        // The order of parts is important: [text, style_source, person_target]
        const contents = { parts: [textPart, styleImagePart, personImagePart] };
        const response = await callGeminiWithRetry(contents);
        return processGeminiResponse(response);
    } catch (error) {
        console.error("An unrecoverable error occurred during image generation.", error);
        const errorMessage = error instanceof Error ? error.message : JSON.stringify(error);
        throw new Error(`The AI model failed to generate an image. Details: ${errorMessage}`);
    }
}
