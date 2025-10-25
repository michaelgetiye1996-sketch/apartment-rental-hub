// Azure Blob Storage Configuration
const AZURE_STORAGE_ACCOUNT = 'rentalappstorage01';
const CONTAINER_NAME = 'images';
const SAS_TOKEN = 'sv=2024-11-04&ss=bft&srt=sco&sp=rwdlacuiytfx&se=2026-10-25T11:24:46Z&st=2025-10-25T03:09:46Z&spr=https,http&sig=%2F6%2B4MEaWv2zY7VvGjixehpHOkX0UtvCCl9Vrir29PLU%3D';

// Global variables
let uploadedImages = [];
let apartments = [];

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    // Set up image upload functionality
    setupImageUpload();
    
    // Set up form submission
    setupFormSubmission();
    
    // Load existing apartments
    loadApartments();
    
    // Set up search functionality
    setupSearch();
}

// Navigation between sections
function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Remove active class from all nav buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    // Show selected section
    document.getElementById(sectionName + '-section').classList.add('active');
    
    // Add active class to clicked button
    event.target.classList.add('active');
    
    // If showing user section, refresh apartments
    if (sectionName === 'user') {
        // Small delay to ensure the section is visible
        setTimeout(() => {
            loadApartments();
        }, 100);
    }
}

// Image Upload Functionality
function setupImageUpload() {
    const uploadArea = document.getElementById('image-upload-area');
    const imageInput = document.getElementById('image-input');
    
    if (uploadArea && imageInput) {
        // Click to upload
        uploadArea.addEventListener('click', () => {
            imageInput.click();
        });
        
        // Drag and drop
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#5a67d8';
            uploadArea.style.backgroundColor = 'rgba(102, 126, 234, 0.1)';
        });
        
        uploadArea.addEventListener('dragleave', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#667eea';
            uploadArea.style.backgroundColor = 'rgba(102, 126, 234, 0.05)';
        });
        
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#667eea';
            uploadArea.style.backgroundColor = 'rgba(102, 126, 234, 0.05)';
            
            const files = e.dataTransfer.files;
            handleImageFiles(files);
        });
        
        // File input change
        imageInput.addEventListener('change', (e) => {
            handleImageFiles(e.target.files);
        });
    }
}

function handleImageFiles(files) {
    Array.from(files).forEach(file => {
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const imageData = {
                    file: file,
                    url: e.target.result,
                    id: Date.now() + Math.random()
                };
                uploadedImages.push(imageData);
                displayImagePreview(imageData);
            };
            reader.readAsDataURL(file);
        }
    });
}

function displayImagePreview(imageData) {
    const preview = document.getElementById('image-preview');
    if (preview) {
        const imageDiv = document.createElement('div');
        imageDiv.className = 'preview-image';
        imageDiv.innerHTML = `
            <img src="${imageData.url}" alt="Preview">
            <button class="remove-image" onclick="removeImage('${imageData.id}')">
                <i class="fas fa-times"></i>
            </button>
        `;
        preview.appendChild(imageDiv);
    }
}

function removeImage(imageId) {
    uploadedImages = uploadedImages.filter(img => img.id != imageId);
    const element = document.querySelector(`[onclick="removeImage('${imageId}')"]`);
    if (element && element.parentElement) {
        element.parentElement.remove();
    }
}

// Form Submission
function setupFormSubmission() {
    const form = document.getElementById('apartment-form');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            if (uploadedImages.length === 0) {
                showNotification('Please upload at least one image', 'error');
                return;
            }
            
            const submitBtn = document.querySelector('.submit-btn');
            const originalText = submitBtn ? submitBtn.innerHTML : '';
            if (submitBtn) {
                submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Uploading...';
                submitBtn.disabled = true;
            }
            
            try {
                // Upload images to Azure Blob Storage
                const imageUrls = await uploadImagesToBlob();
                
                // Create apartment object
                const apartment = {
                    id: Date.now().toString(),
                    title: document.getElementById('apartment-title').value,
                    price: parseInt(document.getElementById('price').value),
                    bedrooms: document.getElementById('bedrooms').value,
                    bathrooms: document.getElementById('bathrooms').value,
                    size: document.getElementById('size').value,
                    address: document.getElementById('address').value,
                    description: document.getElementById('description').value,
                    amenities: document.getElementById('amenities').value.split(',').map(a => a.trim()).filter(a => a),
                    contactEmail: document.getElementById('contact-email').value,
                    contactPhone: document.getElementById('contact-phone').value,
                    images: imageUrls,
                    createdAt: new Date().toISOString()
                };
                
                // Save apartment to localStorage
                apartments.push(apartment);
                localStorage.setItem('apartments', JSON.stringify(apartments));
                
                // Reset form
                form.reset();
                uploadedImages = [];
                const imagePreview = document.getElementById('image-preview');
                if (imagePreview) {
                    imagePreview.innerHTML = '';
                }
                
                showNotification('Apartment uploaded successfully!', 'success');
                
            } catch (error) {
                console.error('Upload error:', error);
                showNotification('Error uploading apartment. Please try again.', 'error');
            } finally {
                if (submitBtn) {
                    submitBtn.innerHTML = originalText;
                    submitBtn.disabled = false;
                }
            }
        });
    }
}

// Azure Blob Storage Upload
async function uploadImagesToBlob() {
    const imageUrls = [];
    
    for (const imageData of uploadedImages) {
        try {
            const fileName = `apartment_${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${imageData.file.name.split('.').pop()}`;
            const blobUrl = `https://${AZURE_STORAGE_ACCOUNT}.blob.core.windows.net/${CONTAINER_NAME}/${fileName}?${SAS_TOKEN}`;
            
            console.log('Uploading to:', blobUrl);
            
            const response = await fetch(blobUrl, {
                method: 'PUT',
                body: imageData.file,
                headers: {
                    'x-ms-blob-type': 'BlockBlob',
                    'Content-Type': imageData.file.type
                }
            });
            
            console.log('Upload response:', response.status, response.statusText);
            
            if (response.ok) {
                // ← FIXED: Add SAS token for display
                const imageUrl = `https://${AZURE_STORAGE_ACCOUNT}.blob.core.windows.net/${CONTAINER_NAME}/${fileName}?${SAS_TOKEN}`;
                imageUrls.push(imageUrl);
                console.log('Successfully uploaded:', imageUrl);
            } else {
                const errorText = await response.text();
                console.error('Upload failed:', response.status, response.statusText, errorText);
                throw new Error(`Upload failed: ${response.statusText}`);
            }
        } catch (error) {
            console.error('Error uploading image:', error);
            throw error;
        }
    }
    
    return imageUrls;
}

// Load Apartments
function loadApartments() {
    const storedApartments = localStorage.getItem('apartments');
    if (storedApartments) {
        apartments = JSON.parse(storedApartments);
    }
    
    // Only display if we're in the user section
    const userSection = document.getElementById('user-section');
    if (userSection && userSection.classList.contains('active')) {
        displayApartments(apartments);
    }
}

function displayApartments(apartmentsToShow) {
    const grid = document.getElementById('apartments-grid');
    const loading = document.getElementById('loading');
    
    if (!grid) return;
    
    // Hide loading if it exists
    if (loading) {
        loading.style.display = 'none';
    }
    
    if (apartmentsToShow.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; color: white; padding: 3rem;">
                <i class="fas fa-home" style="font-size: 3rem; margin-bottom: 1rem; opacity: 0.5;"></i>
                <h3>No apartments found</h3>
                <p>Be the first to upload an apartment!</p>
            </div>
        `;
        return;
    }
    
    grid.innerHTML = '';
    
    apartmentsToShow.forEach(apartment => {
        const apartmentCard = createApartmentCard(apartment);
        grid.appendChild(apartmentCard);
    });
}

function createApartmentCard(apartment) {
    const card = document.createElement('div');
    card.className = 'apartment-card';
    
    const amenitiesHtml = apartment.amenities.map(amenity => 
        `<span class="amenity-tag">${amenity}</span>`
    ).join('');
    
    card.innerHTML = `
        <img src="${apartment.images[0]}" alt="${apartment.title}" class="apartment-image" onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzUwIiBoZWlnaHQ9IjI1MCIgdmlld0JveD0iMCAwIDM1MCAyNTAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIzNTAiIGhlaWdodD0iMjUwIiBmaWxsPSIjRjNGNEY2Ii8+CjxwYXRoIGQ9Ik0xNzUgMTI1TDE0MCA5MEgxNzVMMjEwIDEyNUgxNzVaIiBmaWxsPSIjRTVFN0VCIi8+Cjx0ZXh0IHg9IjE3NSIgeT0iMTQwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSIjOUNBM0FGIiBmb250LWZhbWlseT0ic3lzdGVtLXVpIiBmb250LXNpemU9IjE0Ij5ObyBJbWFnZTwvdGV4dD4KPC9zdmc+'">
        <div class="apartment-content">
            <h3 class="apartment-title">${apartment.title}</h3>
            <div class="apartment-price">$${apartment.price.toLocaleString()}/month</div>
            <div class="apartment-details">
                <span><i class="fas fa-bed"></i> ${apartment.bedrooms} bed</span>
                <span><i class="fas fa-bath"></i> ${apartment.bathrooms} bath</span>
                ${apartment.size ? `<span><i class="fas fa-ruler-combined"></i> ${apartment.size} sq ft</span>` : ''}
            </div>
            <div class="apartment-address">
                <i class="fas fa-map-marker-alt"></i> ${apartment.address}
            </div>
            ${apartment.description ? `<div class="apartment-description">${apartment.description}</div>` : ''}
            ${apartment.amenities.length > 0 ? `<div class="apartment-amenities">${amenitiesHtml}</div>` : ''}
            <div class="contact-info">
                <p><i class="fas fa-envelope"></i> ${apartment.contactEmail}</p>
                ${apartment.contactPhone ? `<p><i class="fas fa-phone"></i> ${apartment.contactPhone}</p>` : ''}
                <button class="contact-btn" onclick="contactOwner('${apartment.id}')">
                    <i class="fas fa-phone"></i> Contact Owner
                </button>
            </div>
        </div>
    `;
    
    return card;
}

// Search Functionality
function setupSearch() {
    const searchLocation = document.getElementById('search-location');
    const maxPrice = document.getElementById('max-price');
    const minBedrooms = document.getElementById('min-bedrooms');
    
    if (searchLocation) searchLocation.addEventListener('input', searchApartments);
    if (maxPrice) maxPrice.addEventListener('input', searchApartments);
    if (minBedrooms) minBedrooms.addEventListener('change', searchApartments);
}

function searchApartments() {
    const location = document.getElementById('search-location')?.value.toLowerCase() || '';
    const maxPrice = parseInt(document.getElementById('max-price')?.value) || Infinity;
    const minBedrooms = parseInt(document.getElementById('min-bedrooms')?.value) || 0;
    
    const filteredApartments = apartments.filter(apartment => {
        const matchesLocation = !location || 
            apartment.address.toLowerCase().includes(location) ||
            apartment.title.toLowerCase().includes(location);
        
        const matchesPrice = apartment.price <= maxPrice;
        
        const apartmentBedrooms = parseInt(apartment.bedrooms);
        const matchesBedrooms = minBedrooms === 0 || apartmentBedrooms >= minBedrooms;
        
        return matchesLocation && matchesPrice && matchesBedrooms;
    });
    
    displayApartments(filteredApartments);
}

// Contact Owner
function contactOwner(apartmentId) {
    const apartment = apartments.find(apt => apt.id === apartmentId);
    if (apartment) {
        const subject = encodeURIComponent(`Interested in ${apartment.title}`);
        const body = encodeURIComponent(`Hi,\n\nI'm interested in your apartment: ${apartment.title}\nLocated at: ${apartment.address}\nPrice: $${apartment.price}/month\n\nPlease let me know if it's still available.\n\nThank you!`);
        
        window.open(`mailto:${apartment.contactEmail}?subject=${subject}&body=${body}`);
    }
}

// Notification System
function showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    if (notification) {
        notification.textContent = message;
        notification.className = `notification ${type} show`;
        
        setTimeout(() => {
            notification.classList.remove('show');
        }, 3000);
    }
}

// Utility Functions
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

// Error handling for image loading
document.addEventListener('error', function(e) {
    if (e.target.tagName === 'IMG') {
        e.target.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzUwIiBoZWlnaHQ9IjI1MCIgdmlld0JveD0iMCAwIDM1MCAyNTAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIzNTAiIGhlaWdodD0iMjUwIiBmaWxsPSIjRjNGNEY2Ii8+CjxwYXRoIGQ9Ik0xNzUgMTI1TDE0MCA5MEgxNzVMMjEwIDEyNUgxNzVaIiBmaWxsPSIjRTVFN0VCIi8+Cjx0ZXh0IHg9IjE3NSIgeT0iMTQwIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIiBmaWxsPSIjOUNBM0FGIiBmb250LWZhbWlseT0ic3lzdGVtLXVpIiBmb250LXNpemU9IjE0Ij5ObyBJbWFnZTwvdGV4dD4KPC9zdmc+';
    }
}, true);