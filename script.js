const API_URL = 'https://api.escuelajs.co/api/v1/products';

let allProducts = [];
let currentViewProducts = [];
let currentPage = 1;
let itemsPerPage = 10;
let sortConfig = { key: null, direction: 'asc' }; // 'asc' or 'desc'

// DOM Elements
const productTableBody = document.getElementById('productTableBody');
const searchInput = document.getElementById('searchInput');
const itemsPerPageSelect = document.getElementById('itemsPerPage');
const paginationElement = document.getElementById('pagination');
const loadingSpinner = document.getElementById('loadingSpinner');

// Toast
const toastElement = document.getElementById('liveToast');
const toastMessage = document.getElementById('toastMessage');
const toast = new bootstrap.Toast(toastElement);

function showToast(message, isError = false) {
    toastMessage.textContent = message;
    toastElement.classList.remove('text-bg-success', 'text-bg-danger');
    toastElement.classList.add(isError ? 'text-bg-danger' : 'text-bg-success');
    toast.show();
}

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
    fetchProducts();

    // Event Listeners
    searchInput.addEventListener('input', handleSearch);
    itemsPerPageSelect.addEventListener('change', handleItemsPerPageChange);

    // Live preview for image edit
    const editImageInput = document.getElementById('editImage');
    const detailImage = document.getElementById('detailImage');

    editImageInput.addEventListener('input', (e) => {
        const url = e.target.value;
        if (url) {
            // Reset to checking state or directly try load
            detailImage.src = url;
            // Clear any previous error indication on input
            editImageInput.classList.remove('is-invalid');
        }
    });

    // Handle Image Load Error in Modal
    detailImage.onerror = function () {
        if (this.src !== 'https://placehold.co/400?text=Invalid+Image') {
            this.src = 'https://placehold.co/400?text=Invalid+Image';
            if (editImageInput.value) {
                editImageInput.classList.add('is-invalid');
                showToast('Invalid Image URL. Please use a direct link (jpg/png).', true);
            }
        }
    };
});

// Fetch Data
async function fetchProducts() {
    showLoading(true);
    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error('Failed to fetch data');
        allProducts = await response.json();

        // Initial setup
        currentViewProducts = [...allProducts];
        renderTable();
    } catch (error) {
        console.error(error);
        showToast('Error loading products', true);
    } finally {
        showLoading(false);
    }
}

// Render Table
function renderTable() {
    productTableBody.innerHTML = '';

    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedItems = currentViewProducts.slice(startIndex, endIndex);

    if (paginatedItems.length === 0) {
        productTableBody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">No products found.</td></tr>';
        renderPagination();
        return;
    }

    paginatedItems.forEach(product => {
        // Safe image handling
        let imageSrc = 'https://placehold.co/100?text=No+Image';
        if (product.images && product.images.length > 0) {
            // Clean up image URL if it comes with brackets/quotes as per some fake APIs quirks
            let rawUrl = product.images[0];
            if (rawUrl.startsWith('["') && rawUrl.endsWith('"]')) {
                rawUrl = rawUrl.substring(2, rawUrl.length - 2);
            }
            imageSrc = rawUrl;
        }

        const row = document.createElement('tr');
        row.innerHTML = `
            <td class="ps-4 fw-medium text-secondary">#${product.id}</td>
            <td>
                <img src="${imageSrc}" alt="${product.title}" class="product-thumb shadow-sm" onerror="this.src='https://placehold.co/100?text=Error'">
            </td>
            <td style="max-width: 300px;">
                <div class="fw-bold text-white">${product.title}</div>
                <div class="description-tooltip">${product.description}</div>
            </td>
            <td><span class="badge bg-dark border border-secondary text-secondary-emphasis rounded-pill">${product.category?.name || 'Uncategorized'}</span></td>
            <td class="fw-bold text-success">$${product.price}</td>
            <td class="text-end pe-4">
                <button class="btn btn-sm btn-icon btn-outline-primary border-0" onclick="openDetailModal(${product.id})" title="View Details">
                    <i class="bi bi-eye-fill"></i>
                </button>
            </td>
        `;
        productTableBody.appendChild(row);
    });

    renderPagination();
}

// Search
function handleSearch(e) {
    const term = e.target.value.toLowerCase();
    currentViewProducts = allProducts.filter(p =>
        p.title.toLowerCase().includes(term)
    );
    currentPage = 1; // Reset to first page

    // Re-apply sort if active
    if (sortConfig.key) {
        sortProducts(sortConfig.key, sortConfig.direction, false);
    }

    renderTable();
}

// Pagination
function handleItemsPerPageChange(e) {
    itemsPerPage = parseInt(e.target.value);
    currentPage = 1;
    renderTable();
}

function renderPagination() {
    paginationElement.innerHTML = '';
    const totalPages = Math.ceil(currentViewProducts.length / itemsPerPage);

    if (totalPages <= 1) return;

    // Previous
    const prevLi = document.createElement('li');
    prevLi.className = `page-item ${currentPage === 1 ? 'disabled' : ''}`;
    prevLi.innerHTML = `<button class="page-link" onclick="goToPage(${currentPage - 1})"><i class="bi bi-chevron-left"></i></button>`;
    paginationElement.appendChild(prevLi);

    // Page Numbers (Show window of 5 usually, simplifying here to all or max 5 smart logic if needed, but simple for now)
    let startPage = Math.max(1, currentPage - 2);
    let endPage = Math.min(totalPages, startPage + 4);

    if (endPage - startPage < 4) {
        startPage = Math.max(1, endPage - 4);
    }

    for (let i = startPage; i <= endPage; i++) {
        const li = document.createElement('li');
        li.className = `page-item ${i === currentPage ? 'active' : ''}`;
        li.innerHTML = `<button class="page-link" onclick="goToPage(${i})">${i}</button>`;
        paginationElement.appendChild(li);
    }

    // Next
    const nextLi = document.createElement('li');
    nextLi.className = `page-item ${currentPage === totalPages ? 'disabled' : ''}`;
    nextLi.innerHTML = `<button class="page-link" onclick="goToPage(${currentPage + 1})"><i class="bi bi-chevron-right"></i></button>`;
    paginationElement.appendChild(nextLi);
}

function goToPage(page) {
    if (page < 1 || page > Math.ceil(currentViewProducts.length / itemsPerPage)) return;
    currentPage = page;
    renderTable();
}

// Sort
function handleSort(key) {
    // Toggle direction
    if (sortConfig.key === key) {
        sortConfig.direction = sortConfig.direction === 'asc' ? 'desc' : 'asc';
    } else {
        sortConfig.key = key;
        sortConfig.direction = 'asc'; // Default new sort to asc
    }

    // Update icons
    document.querySelectorAll('.bi-arrow-down-up').forEach(icon => icon.className = 'bi bi-arrow-down-up ms-1 text-secondary');

    const icon = document.getElementById(`sortIcon-${key}`);
    icon.className = sortConfig.direction === 'asc'
        ? 'bi bi-sort-down ms-1 text-primary'
        : 'bi bi-sort-up ms-1 text-primary';

    sortProducts(key, sortConfig.direction, true);
}

function sortProducts(key, direction, render = true) {
    currentViewProducts.sort((a, b) => {
        let valA = a[key];
        let valB = b[key];

        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();

        if (valA < valB) return direction === 'asc' ? -1 : 1;
        if (valA > valB) return direction === 'asc' ? 1 : -1;
        return 0;
    });

    if (render) renderTable();
}

// Export CSV
function exportCSV() {
    if (currentViewProducts.length === 0) {
        showToast('No data to export', true);
        return;
    }

    const headers = ['ID', 'Title', 'Price', 'Category', 'Description', 'Image'];
    const rows = currentViewProducts.map(p => [
        p.id,
        `"${p.title.replace(/"/g, '""')}"`, // Escape quotes
        p.price,
        p.category?.name || 'N/A',
        `"${p.description.replace(/"/g, '""')}"`,
        p.images?.[0] || ''
    ]);

    const csvContent = [
        headers.join(','),
        ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'products_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// Create Product
async function createNewProduct() {
    const title = document.getElementById('createTitle').value;
    const price = document.getElementById('createPrice').value;
    const description = document.getElementById('createDescription').value;
    const categoryId = document.getElementById('createCategoryId').value;
    const image = document.getElementById('createImage').value;
    const password = document.getElementById('createPassword').value;

    if (!title || !price || !description || !categoryId || !image) {
        showToast('Please fill all fields', true);
        return;
    }

    const newProduct = {
        title,
        price: parseFloat(price),
        description,
        categoryId: parseInt(categoryId),
        images: [image]
    };

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(newProduct)
        });

        if (response.ok) {
            const created = await response.json();

            // Save password if provided
            if (password) {
                const passwords = JSON.parse(localStorage.getItem('dashboard_passwords') || '{}');
                passwords[created.id] = password;
                localStorage.setItem('dashboard_passwords', JSON.stringify(passwords));
            }

            allProducts.unshift(created); // Add to local state (fake persistence)
            handleSearch({ target: { value: searchInput.value } }); // Refresh view

            // Close modal
            const modalEl = document.getElementById('createProductModal');
            const modal = bootstrap.Modal.getInstance(modalEl);
            modal.hide();

            // Reset form
            document.getElementById('createForm').reset();

            showToast('Product created successfully');
        } else {
            throw new Error('API Error');
        }
    } catch (error) {
        console.error(error);
        showToast('Failed to create product', true);
    }
}

// View/Edit Detail Logic
let currentDetailId = null;

function openDetailModal(id) {
    const product = allProducts.find(p => p.id === id);
    if (!product) return;

    currentDetailId = id;

    // Populate View Mode
    document.getElementById('detailTitle').textContent = product.title;
    document.getElementById('detailPrice').textContent = product.price;
    document.getElementById('detailDescription').textContent = product.description;
    document.getElementById('detailCategory').textContent = product.category?.name || 'N/A';
    document.getElementById('detailId').textContent = product.id;

    // Safe Image
    let img = 'https://placehold.co/400?text=No+Image';
    if (product.images?.length > 0) {
        let rawUrl = product.images[0];
        if (rawUrl.startsWith('["') && rawUrl.endsWith('"]')) {
            rawUrl = rawUrl.substring(2, rawUrl.length - 2);
        }
        img = rawUrl;
    }
    document.getElementById('detailImage').src = img;

    // Populate Edit Mode (in case user clicks edit)
    document.getElementById('editId').value = product.id;
    document.getElementById('editTitle').value = product.title;
    document.getElementById('editPrice').value = product.price;
    document.getElementById('editDescription').value = product.description;

    // Set current image url to input
    document.getElementById('editImage').value = img;

    // Reset View State
    document.getElementById('passwordChallenge').classList.add('d-none'); // Hide challenge
    document.getElementById('challengeInput').value = '';
    document.getElementById('challengeError').classList.add('d-none');

    toggleEditMode(false);

    const modal = new bootstrap.Modal(document.getElementById('productDetailModal'));
    modal.show();
}

function checkPasswordRequirement() {
    const passwords = JSON.parse(localStorage.getItem('dashboard_passwords') || '{}');
    if (passwords[currentDetailId]) {
        // Has password -> Show challenge
        document.getElementById('viewMode').classList.add('d-none');
        document.getElementById('editBtn').classList.add('d-none');
        document.getElementById('passwordChallenge').classList.remove('d-none');
    } else {
        // No password -> Go straight to edit
        toggleEditMode(true);
    }
}

function verifyPassword() {
    const input = document.getElementById('challengeInput').value;
    const passwords = JSON.parse(localStorage.getItem('dashboard_passwords') || '{}');
    const correct = passwords[currentDetailId];

    if (input === correct) {
        document.getElementById('passwordChallenge').classList.add('d-none');
        toggleEditMode(true);
    } else {
        document.getElementById('challengeError').classList.remove('d-none');
    }
}

function toggleEditMode(isEdit) {
    const viewMode = document.getElementById('viewMode');
    const editForm = document.getElementById('editForm');
    const editBtn = document.getElementById('editBtn');
    const saveBtn = document.getElementById('saveBtn');
    const cancelEditBtn = document.getElementById('cancelEditBtn');

    if (isEdit) {
        viewMode.classList.add('d-none');
        editForm.classList.remove('d-none');
        editBtn.classList.add('d-none');
        saveBtn.classList.remove('d-none');
        cancelEditBtn.classList.remove('d-none');
    } else {
        viewMode.classList.remove('d-none');
        editForm.classList.add('d-none');
        editBtn.classList.remove('d-none');
        saveBtn.classList.add('d-none');
        cancelEditBtn.classList.add('d-none');
    }
}

async function updateProduct() {
    const id = document.getElementById('editId').value;
    const title = document.getElementById('editTitle').value;
    const price = document.getElementById('editPrice').value;
    const description = document.getElementById('editDescription').value;
    const image = document.getElementById('editImage').value;

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title,
                price: parseFloat(price),
                description,
                images: [image]
            })
        });

        if (response.ok) {
            const updated = await response.json();

            // Update local state
            const index = allProducts.findIndex(p => p.id == id);
            if (index !== -1) {
                // Determine what the API returned. Sometimes it returns only fields updated. 
                // We merge with existing just in case.
                allProducts[index] = { ...allProducts[index], ...updated };
            }

            handleSearch({ target: { value: searchInput.value } }); // Refresh table

            // Refresh modal view data without closing
            document.getElementById('detailTitle').textContent = updated.title;
            document.getElementById('detailPrice').textContent = updated.price;
            document.getElementById('detailDescription').textContent = updated.description;

            toggleEditMode(false);
            showToast('Product updated successfully');
        } else {
            throw new Error('Update failed');
        }
    } catch (error) {
        console.error(error);
        showToast('Failed to update product', true);
    }
}

function showLoading(active) {
    if (active) {
        loadingSpinner.classList.remove('d-none');
    } else {
        loadingSpinner.classList.add('d-none');
    }
}
