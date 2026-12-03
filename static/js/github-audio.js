// static/js/github-audio.js

document.addEventListener('DOMContentLoaded', function() {
    // Initialize all GitHub audio players on the page
    const audioPlayers = document.querySelectorAll('.github-audio-player');
    
    audioPlayers.forEach(function(playerContainer) {
        const audio = playerContainer.querySelector('.github-audio');
        const loadingEl = playerContainer.querySelector('.audio-loading');
        const errorEl = playerContainer.querySelector('.audio-error');
        
        if (!audio) return;
        
        // Get the filename from the data attribute
        const fileName = playerContainer.getAttribute('data-file');
        
        // Show loading state when audio starts loading
        audio.addEventListener('loadstart', function() {
            if (loadingEl) {
                loadingEl.style.display = 'flex';
            }
            if (errorEl) {
                errorEl.style.display = 'none';
            }
        });
        
        // Hide loading state when metadata is loaded
        audio.addEventListener('loadedmetadata', function() {
            if (loadingEl) {
                loadingEl.style.display = 'none';
            }
            
            // Update duration in footer if element exists but no duration was provided
            const durationEl = playerContainer.querySelector('.duration');
            if (durationEl && !durationEl.textContent.includes(':')) {
                const duration = formatDuration(audio.duration);
                if (duration) {
                    durationEl.textContent = `Duration: ${duration}`;
                }
            }
        });
        
        // Handle loading errors
        audio.addEventListener('error', function(e) {
            if (loadingEl) {
                loadingEl.style.display = 'none';
            }
            if (errorEl) {
                errorEl.style.display = 'block';
            }
            
            console.warn(`GitHub audio loading error for file: ${fileName}`, e);
        });
        
        // Hide error message if audio starts playing successfully
        audio.addEventListener('canplay', function() {
            if (errorEl) {
                errorEl.style.display = 'none';
            }
        });
        
        // Add keyboard accessibility
        audio.addEventListener('keydown', function(e) {
            // Space bar to play/pause
            if (e.code === 'Space') {
                e.preventDefault();
                if (audio.paused) {
                    audio.play().catch(function(error) {
                        console.warn('Play failed:', error);
                    });
                } else {
                    audio.pause();
                }
            }
            // Arrow keys for seeking
            else if (e.code === 'ArrowLeft') {
                e.preventDefault();
                audio.currentTime = Math.max(0, audio.currentTime - 10);
            }
            else if (e.code === 'ArrowRight') {
                e.preventDefault();
                audio.currentTime = Math.min(audio.duration, audio.currentTime + 10);
            }
        });
    });
    
    // Utility function to format duration
    function formatDuration(seconds) {
        if (isNaN(seconds) || seconds === 0) return null;
        
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const remainingSeconds = Math.floor(seconds % 60);
        
        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
        }
        return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
    }
});

// Global function for copy to clipboard (used by the HTML)
window.copyToClipboard = function(text) {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
            showCopySuccess(event.target);
        }).catch(err => {
            console.error('Failed to copy text: ', err);
            fallbackCopyText(text, event.target);
        });
    } else {
        fallbackCopyText(text, event.target);
    }
};

function showCopySuccess(button) {
    const originalText = button.innerHTML;
    button.innerHTML = '✅ Copied!';
    button.style.background = '#28a745';
    button.style.color = 'white';
    
    setTimeout(() => {
        button.innerHTML = originalText;
        button.style.background = '';
        button.style.color = '';
    }, 2000);
}

function fallbackCopyText(text, button) {
    // Fallback for older browsers
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'absolute';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.select();
    
    try {
        document.execCommand('copy');
        showCopySuccess(button);
    } catch (err) {
        console.error('Fallback copy failed');
        const originalText = button.innerHTML;
        button.innerHTML = '❌ Copy failed';
        setTimeout(() => {
            button.innerHTML = originalText;
        }, 2000);
    }
    
    document.body.removeChild(textArea);
}