function filterPolicies(keyword) {
    const kw = (keyword || '').trim().toLowerCase();
    document.querySelectorAll('.policy-card-item').forEach(card => {
        const text = (card.textContent || '').toLowerCase();
        card.style.display = (!kw || text.includes(kw)) ? '' : 'none';
    });
}
